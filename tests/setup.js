/**
 * Jest 테스트 환경 셋업 파일
 * 
 * 모든 테스트 파일 실행 전에 이 파일의 코드가 실행됩니다.
 * 테스트 환경 구성 및 전역 모킹을 설정할 수 있습니다.
 */

// 전역 타임아웃 설정
jest.setTimeout(10000);

// 콘솔 경고 무시 (필요 시 주석 해제)
// console.warn = jest.fn();

// 브라우저 환경 모킹
global.fetch = jest.fn(() => 
  Promise.resolve({
    json: () => Promise.resolve({}),
    text: () => Promise.resolve(''),
    blob: () => Promise.resolve(new Blob()),
    ok: true,
    status: 200,
    headers: new Headers(),
  })
);

// localStorage 모킹
global.localStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};

// sessionStorage 모킹
global.sessionStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};

// Canvas API 모킹
HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
  clearRect: jest.fn(),
  drawImage: jest.fn(),
  fillRect: jest.fn(),
  fillText: jest.fn(),
  beginPath: jest.fn(),
  arc: jest.fn(),
  fill: jest.fn(),
  stroke: jest.fn(),
  getImageData: jest.fn(() => ({
    data: new Uint8ClampedArray(4),
    width: 1,
    height: 1,
  })),
  putImageData: jest.fn(),
  createImageData: jest.fn(() => ({
    data: new Uint8ClampedArray(4),
    width: 1,
    height: 1,
  })),
  save: jest.fn(),
  restore: jest.fn(),
  translate: jest.fn(),
  rotate: jest.fn(),
  scale: jest.fn(),
}));

// Web Worker 모킹
class MockWorker {
  constructor(stringUrl) {
    this.url = stringUrl;
    this.onmessage = jest.fn();
    this.addEventListener = jest.fn();
    this.removeEventListener = jest.fn();
    this.terminate = jest.fn();
  }
  
  postMessage(msg) {
    this.onmessage({ data: msg });
  }
}

global.Worker = MockWorker;

// Firebase 모킹 (기본)
jest.mock('firebase/app', () => ({
  initializeApp: jest.fn(),
  getApp: jest.fn(),
}));

jest.mock('firebase/auth', () => ({
  getAuth: jest.fn(() => ({})),
  signInWithPopup: jest.fn(),
  GoogleAuthProvider: jest.fn(() => ({})),
  onAuthStateChanged: jest.fn(),
  signOut: jest.fn(),
}));

// 테스트 완료 후 모킹 정리
afterAll(() => {
  jest.clearAllMocks();
});