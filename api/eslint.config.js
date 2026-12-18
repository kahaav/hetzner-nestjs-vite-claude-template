import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

// Class and object methods are allowed, and so are generators, which have no arrow form.
const arrowFunctionsOnly = [
  'error',
  {
    selector:
      ':matches(FunctionDeclaration, :not(MethodDefinition, Property[method=true], Property[kind=/^[gs]et$/]) > FunctionExpression)[generator=false]',
    message: 'Use an arrow function.',
  },
];

// Formatting is left to Prettier.
export default defineConfig([
  globalIgnores(['dist', 'coverage', 'test-report', '.claude']),
  js.configs.recommended,
  {
    files: ['scripts/**/*.js'],
    languageOptions: { globals: { console: 'readonly' } },
  },
  { rules: { 'no-restricted-syntax': arrowFunctionsOnly } },
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommended],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-floating-promises': 'error',
    },
  },
]);
