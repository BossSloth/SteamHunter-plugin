local logger = require("logger")
local millennium = require("millennium")
local http = require("http")
local json = require("json")
local utils = require("utils")
local fs = require("fs")

-- A packed .star has no plugin folder, so settings live in Millennium's data folder.
local DATA_DIR = millennium.steam_path() .. "/millennium/data/achievement-groups"
fs.create_directories(DATA_DIR)

local SETTINGS_FILE = fs.join(DATA_DIR, "settings.json")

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
    ["Accept"] = "application/json",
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

---@ffi
---@param appId string
---@param includeMultiplayerGroup boolean
---@return string
function RequestAchievementGroups(appId, includeMultiplayerGroup)
    return Request(string.format("https://steamhunters.com/api/GetAchievementGroups/v1?appid=%s&includeMultiplayerGroup=%s",
        appId, tostring(includeMultiplayerGroup == true)))
end

---@ffi
---@param appId string
---@return string
function RequestAchievements(appId)
    return Request(string.format("https://steamhunters.com/api/apps/%s/achievements", appId))
end

---@ffi
---@param appId string
---@return string
function RequestSteamGameInfo(appId)
    return Request(string.format("https://steamhunters.com/api/apps/%s", appId))
end

---@ffi
---@return string
function RequestAchievementTags()
    return Request("https://steamhunters.com/api/achievement-tags")
end

---@ffi
---@param appIds string
---@return string
function RequestDlcGameInfo(appIds)
    return Request(string.format("https://steamhunters.com/api/apps?appIds=%s", appIds))
end

---@ffi
---@return string
function GetSettings()
    return json.encode(settings)
end

---@ffi
---@param newSettings string
---@return string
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
            [=[((View,nativeContent)=>\5.isPanel&&\5.viewersteamid&&\5.targetsteamid===\5.viewersteamid&&View?(0,\2.jsx)(View,{appid:\5.appid,compareTo:\3,isOverlayPinned:\5.isOverlayPinned,nativeContent},\5.appid):nativeContent)(window.PLUGIN_LIST&&#{{self}}?.SteamHunterAchievementView,\1)\4]=]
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
