module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/src/**/*.spec.ts'],
  moduleNameMapper: { '^~/(.*)$': '<rootDir>/src/$1' },
  transform: {
    '^.+\\.ts$': 'ts-jest',
    '^.+\\.js$': [
      'ts-jest',
      { tsconfig: { allowJs: true, module: 'CommonJS' } }
    ]
  },
  transformIgnorePatterns: ['/node_modules/(?!@scalar/)']
};
