/**
 * 상태 관리 모듈
 * 
 * 게임의 전체 상태를 관리하고 상태 변경 시 이벤트를 발행하는 시스템을 제공합니다.
 * 불변성 원칙을 따라 상태를 관리하며, 상태 변경은 항상 이 모듈을 통해 이루어져야 합니다.
 */
import eventBus, { EVENTS } from './event-bus';

// 게임 상태 상수
export const GAME_STATUS = {
  IDLE: 'idle',
  LOADING: 'loading',
  READY: 'ready',
  PLAYING: 'playing',
  PAUSED: 'paused',
  COMPLETED: 'completed',
};

// 초기 상태 정의
const initialState = {
  // 게임 상태
  game: {
    status: GAME_STATUS.IDLE,
    timeElapsed: 0,
    score: 0,
    hintsUsed: 0,
    hintsRemaining: 3,
    level: 1,
    difficulty: 'easy',
  },
  
  // 이미지 상태
  images: {
    original: null,
    modified: null,
    isLoading: false,
    loadingProgress: 0,
    error: null,
  },
  
  // 차이점 상태
  differences: {
    total: 0,
    found: 0,
    areas: [],
    foundAreas: [],
  },
  
  // 사용자 상태
  user: {
    isAuthenticated: false,
    uid: null,
    displayName: null,
    email: null,
    photoURL: null,
  },
};

// 현재 상태 (깊은 복사로 초기화)
let state = JSON.parse(JSON.stringify(initialState));

// 상태 관리자 객체
const stateManager = {
  /**
   * 전체 상태 또는 특정 경로의 상태를 반환합니다.
   * @param {string|null} path - 상태 경로 (e.g., 'game.score')
   * @returns {any} 요청된 상태 값
   */
  getState(path = null) {
    if (!path) {
      return JSON.parse(JSON.stringify(state)); // 깊은 복사 반환
    }
    
    const keys = path.split('.');
    let current = state;
    
    for (const key of keys) {
      if (current[key] === undefined) {
        return undefined;
      }
      current = current[key];
    }
    
    return current;
  },
  
  /**
   * 상태를 업데이트하고 관련 이벤트를 발행합니다.
   * @param {string} path - 업데이트할 상태 경로 (e.g., 'game.score')
   * @param {any} value - 새 값
   * @param {string|null} eventType - 발행할 이벤트 타입 (없으면 이벤트 발행 안 함)
   */
  setState(path, value, eventType = null) {
    const keys = path.split('.');
    let current = state;
    
    // 마지막 키를 제외한 경로 순회
    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i];
      if (current[key] === undefined) {
        current[key] = {};
      }
      current = current[key];
    }
    
    // 값 설정
    const lastKey = keys[keys.length - 1];
    current[lastKey] = value;
    
    // 이벤트 발행 (지정된 경우)
    if (eventType) {
      eventBus.emit(eventType, { path, value, state: this.getState() });
    }
  },
  
  /**
   * 게임 상태를 초기 상태로 재설정합니다.
   */
  resetState() {
    state = JSON.parse(JSON.stringify(initialState));
    eventBus.emit(EVENTS.GAME_RESET, { state: this.getState() });
  },
  
  /**
   * 현재 상태의 스냅샷을 로컬 스토리지에 저장합니다.
   */
  saveStateToStorage() {
    try {
      localStorage.setItem('gameState', JSON.stringify(state));
    } catch (error) {
      console.error('Failed to save state to local storage:', error);
    }
  },
  
  /**
   * 로컬 스토리지에서 상태를 복원합니다.
   * @returns {boolean} 복원 성공 여부
   */
  loadStateFromStorage() {
    try {
      const savedState = localStorage.getItem('gameState');
      if (savedState) {
        state = JSON.parse(savedState);
        eventBus.emit(EVENTS.UI_UPDATE, { state: this.getState() });
        return true;
      }
    } catch (error) {
      console.error('Failed to load state from local storage:', error);
    }
    return false;
  },
};

export default stateManager;