import { createTheme, type MantineColorsTuple } from '@mantine/core';

const ufrgsBlue: MantineColorsTuple = [
  '#e6f2fb',
  '#c9e4f7',
  '#9cc9ee',
  '#66aede',
  '#4da3ff',
  '#2a8bd0',
  '#006bb0',
  '#005c99',
  '#0848ca',
  '#063a9e',
];

const surfaceDark: MantineColorsTuple = [
  '#e7eef9',
  '#cbd7e7',
  '#a0b2cb',
  '#7086a4',
  '#3a4d68',
  '#2a3d5a',
  '#152136',
  '#0d1420',
  '#0a101a',
  '#070b12',
];

const dangerRed: MantineColorsTuple = [
  '#fdecee',
  '#fad4d7',
  '#f4a8ad',
  '#ee7c83',
  '#e7565c',
  '#df3038',
  '#D90A14',
  '#b80811',
  '#94060e',
  '#70040a',
];

export const mantineTheme = createTheme({
  primaryColor: 'ufrgs',
  primaryShade: { light: 6, dark: 4 },
  colors: {
    ufrgs: ufrgsBlue,
    dark: surfaceDark,
    red: dangerRed,
  },
  fontFamily: "-apple-system, 'Segoe UI', system-ui, sans-serif",
  fontFamilyMonospace: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  defaultRadius: 'md',
});
