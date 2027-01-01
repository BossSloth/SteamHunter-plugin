import { findClass } from 'millennium';
import css from '../generatedStyles';
import React from 'react';

// Css file is compiled from the scss file adjacent to it.
let achievementsStyles = css;
const steamClassNames = [...achievementsStyles.matchAll(/\.__(\w+)__/g)];
steamClassNames.forEach((className) => {
  if (className[1] === undefined) return;
  const realClassName = findClass(className[1]) as string;
  achievementsStyles = achievementsStyles.replaceAll(className[0], `.${realClassName}`);
});

export function Styles(): React.JSX.Element {
  return <style>{achievementsStyles}</style>;
}
