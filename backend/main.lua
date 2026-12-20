local logger = require("logger")
local millennium = require("millennium")
local http = require("http")
local json = require("json")
local utils = require("utils")
local fs = require("fs")

local function GetPluginDir()
    return fs.parent_path(utils.get_backend_path() or "")
end

local SETTINGS_FILE = fs.join(GetPluginDir(), "settings.json")

local settings = {}

local function LoadSettings()
    if not fs.exists(SETTINGS_FILE) then
        return
    end

    local content, err = utils.read_file(SETTINGS_FILE)
    if not content then
        logger:error("Failed to read settings: " .. (err or "unknown error"))
        return
    end

    local ok, decoded = pcall(json.decode, content)
    if ok and decoded then
        settings = decoded
    else
        logger:error("Failed to parse settings JSON")
    end
end

local DEFAULT_HEADERS = {
    ["Accept"] = "application/json,text/html",
    ["X-Requested-With"] = "Steam",
    ["User-Agent"] =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/89.0.142.86 Safari/537.36"
}

local function Request(url, headers)
    local options = {
        headers = headers or DEFAULT_HEADERS,
        timeout = 20
    }

    if settings.proxyUrl and settings.proxyUrl ~= "" then
        options.proxy = settings.proxyUrl
        options.verify_ssl = false
    end

    local response, err = http.get(url, options)

    if not response then
        logger:error("Request failed: " .. (err or "No response"))
        return json.encode({
            success = false,
            error = err or "No response"
        })
    end

    if response.status ~= 200 then
        return json.encode({
            success = false,
            error = string.format("HTTP %s %s", response.status, response.body or "No response")
        })
    end

    return response.body
end

function RequestAchievementGroups(appId)
    return Request(string.format("https://steamhunters.com/api/GetAchievementGroups/v1?appid=%s", appId))
end

function RequestAchievements(appId)
    return Request(string.format("https://steamhunters.com/api/apps/%s/achievements", appId))
end

function RequestSteamGameInfo(appId)
    return Request(string.format("https://steamhunters.com/api/apps/%s", appId))
end

function ScrapeAchievementDetails(appId)
    local url = string.format("https://steamhunters.com/apps/%s/achievements", appId)

    local html = Request(url)
    if not html or html:find('{"success":false') then
        return html
    end

    -- Find the start of the 'sh' object
    local start_index = html:find("sh%s*=%s*{")
    if not start_index then
        logger:error("Could not find 'sh' object in HTML for appId " .. appId)
        return json.encode({ success = false, error = "Could not find 'sh' data object" })
    end

    local first_brace = html:find("{", start_index)
    local sh_text = html:match("%b{}", first_brace)
    if not sh_text then
        logger:error("Could not find balanced 'sh' object for appId " .. appId)
        return json.encode({ success = false, error = "Could not find balanced 'sh' object" })
    end

    -- Extract 'model' part
    local model_start = sh_text:find("model%s*:%s*{")
    if not model_start then
        logger:error("Could not find 'model' in 'sh' object for appId " .. appId)
        return json.encode({ success = false, error = "Could not find 'model' in 'sh' object" })
    end

    local model_text = sh_text:match("%b{}", model_start)
    if not model_text then
        logger:error("Could not find balanced 'model' object for appId " .. appId)
        return json.encode({ success = false, error = "Could not find balanced 'model' object" })
    end

    return json.encode({
        success = true,
        modelText = model_text
    })
end

function GetSettings()
    return json.encode(settings)
end

function SaveSettings(newSettings)
    local ok, decoded = pcall(json.decode, newSettings)
    if not ok or not decoded then
        return json.encode({ success = false, error = "Invalid JSON" })
    end

    settings = decoded

    local success, err = utils.write_file(SETTINGS_FILE, json.encode(settings))
    if not success then
        return json.encode({ success = false, error = err or "Failed to write settings" })
    end

    return json.encode({ success = true })
end

function on_load()
    LoadSettings()
    millennium.ready()
end

local function chunk_patch(pattern, replace)
    return {
        file = [[chunk~[0-9a-f]+\.js]],
        find = pattern,
        transforms = { { match = pattern, replace = replace } },
    }
end

local function get_patches()
    -- Capture the original body and its context, shared by desktop and gamepad panels.
    local body =
        [=[(\(0,([\w$]+)\.jsxs\)\([\w$]+,\{direction:`column`,gap:\{[^}]+\},children:\[]=] ..
        [=[[^;]{0,180}?setTypeFilter:[\w$]+,[^;]{0,180}?typeFilter:[\w$]+,unlockedSort:[\w$]+,compareTo:([\w$]+)\}\)\]\}\))]=] ..
        [=[(\]\}\)\}\);return\(0,[\w$]+\.jsx\)\([\w$]+,\{value:([\w$]+),children:\(0,[\w$]+\.jsx\)\([\w$]+,\{pinnedAchievements:)]=]

    return {
        -- The schema query tries local data before falling back to GetGameAchievements.
        chunk_patch(
            [=[(queryFn:\(\)=>[\w$]+\([\w$]+,[\w$]+,[\w$]+\.LANGUAGE,[\w$]+\))(,[^{}]{0,100}area:`achievements`)]=],
            [=[\1.then(s=>s.groups.length?(#{{self}}?.patchAchievementSchema?.(s)??s):s)\2]=]
        ),
        -- Both local and remote user queries return this same progress object.
        chunk_patch(
            [=[return(\{appid:[\w$]+,steamid:[\w$]+,achievements:\([\w$]+\?\.achievements\(\).{0,300}?,groups:\([\w$]+\?\.groups\(\).{0,350}?time_completed:[\w$]+\|\|void 0\},[\w$]+\},\{\}\),schema_hash:[\w$]+\})]=],
            [=[return((s)=>#{{self}}?.patchUserAchievements?.(s)??s)(\1)]=]
        ),
        chunk_patch(
            body,
            [=[((View,nativeContent)=>\5.isPanel&&!\5.isOverlayPinned&&\5.viewersteamid&&\5.targetsteamid===\5.viewersteamid&&View?(0,\2.jsx)(View,{appid:\5.appid,compareTo:\3,nativeContent},\5.appid):nativeContent)(#{{self}}?.SteamHunterAchievementView,\1)\4]=]
        ),
        -- Give findModuleExport stable names without changing the native components.
        chunk_patch(
            [=[function ([\w$]+)\([\w$]+\)\{let\{imgURL:[\w$]+,glow:[\w$]+,pauseAnimation:[^}]+,hideNativeTooltip:]=],
            [=[export{\1 as SteamHunterAchievementIcon};\0]=]
        ),
        chunk_patch(
            [=[function ([\w$]+)\([\w$]+\)\{let\{percent:[\w$]+,className:[\w$]+,small:[\w$]+=!1,dlc:[\w$]+=!1\}=[\w$]+;return[^;]{0,80}?nPercent:]=],
            [=[export{\1 as SteamHunterAchievementProgressBar};\0]=]
        ),
        chunk_patch(
            [=[var ([\w$]+)=[\w$]+\(`div`,\{bDOMElementFocusByDefault:!1\}\),[\w$]+=[\w$]+\(`button`,\{bActivateByDefault:]=],
            [=[export{\1 as SteamHunterControllerFocusable};\0]=]
        ),
    }
end

return {
    on_load = on_load,
    patches = get_patches(),
}
