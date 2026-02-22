/**
 * Jest 설정 파일
 * 
 * 테스트 프레임워크 설정을 관리합니다.
 */
module.exports = {
  // 테스트 환경 설정
  testEnvironment: 'jsdom',
  
  // 테스트 파일 패턴
  testMatch: [
    '<rootDir>/tests/**/*.test.js',
    '<rootDir>/src/**/*.test.js',
  ],
  
  // 모듈 변환 설정
  transform: {
    '^.+\\.js$': 'babel-jest',
  },
  
  // 커버리지 설정
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/**/*.test.js',
  ],
  
  // 모듈 경로 별칭 설정
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@core/(.*)$': '<rootDir>/src/core/$1',
    '^@ui/(.*)$': '<rootDir>/src/ui/$1',
    '^@utils/(.*)$': '<rootDir>/src/utils/$1',
    '^@services/(.*)$': '<rootDir>/src/services/$1',
    // CSS 파일 모킹
    '\\.(css|less|scss)$': '<rootDir>/tests/mocks/styleMock.js',
    // 이미지/미디어 파일 모킹
    '\\.(jpg|jpeg|png|gif|webp|svg)$': '<rootDir>/tests/mocks/fileMock.js',
  },
  
  // 테스트 타임아웃 설정 (밀리초)
  testTimeout: 10000,
  
  // 셋업 파일 설정
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],
  
  // 변환 무시 패턴
  transformIgnorePatterns: [
    '/node_modules/(?!mitt).+\\.js$'
  ],
  
  // 테스트 결과 리포터 설정
  reporters: ['default'],
  
  // 테스트 커버리지 임계값 설정
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70,
    },
  },
};