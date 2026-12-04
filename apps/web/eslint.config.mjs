import root from '../../eslint.config.mjs';
import next from '@next/eslint-plugin-next';
import hooks from 'eslint-plugin-react-hooks';

export default [
  ...root,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { '@next/next': next, 'react-hooks': hooks },
    rules: {
      ...next.configs.recommended.rules,
      ...next.configs['core-web-vitals'].rules,
      ...hooks.configs.recommended.rules,
    },
  },
];
