/**
 * 이벤트 버스 모듈
 * 
 * 발행-구독 패턴을 사용한 이벤트 시스템으로,
 * 모듈 간 통신을 위한 중앙 집중식 이벤트 관리를 제공합니다.
 */
import mitt from 'mitt';

// 이벤트 상수 정의
export const EVENTS = {
  // 게임 상태 이벤트
  GAME_INIT: 'game:init',
  GAME_START: 'game:start',
  GAME_PAUSE: 'game:pause',
  GAME_RESUME: 'game:resume',
  GAME_END: 'game:end',
  GAME_RESET: 'game:reset',

  // 이미지 관련 이벤트
  IMAGES_LOADING: 'images:loading',
  IMAGES_LOADED: 'images:loaded',
  IMAGES_ERROR: 'images:error',

  // 차이점 관련 이벤트
  DIFFERENCE_DETECTED: 'difference:detected',
  DIFFERENCE_CLICKED: 'difference:clicked',
  DIFFERENCE_FOUND: 'difference:found',
  ALL_DIFFERENCES_FOUND: 'difference:all_found',

  // UI 관련 이벤트
  UI_UPDATE: 'ui:update',
  TIMER_UPDATE: 'timer:update',
  SCORE_UPDATE: 'score:update',
  HINT_REQUEST: 'hint:request',
  HINT_SHOW: 'hint:show',

  // 사용자 인증 이벤트
  AUTH_STATE_CHANGED: 'auth:state_changed',
  AUTH_LOGIN: 'auth:login',
  AUTH_LOGOUT: 'auth:logout',
  AUTH_ERROR: 'auth:error',
};

// 이벤트 버스 클래스 생성
export class EventBus {
  constructor() {
    this.emitter = mitt();
  }

  /**
   * 이벤트를 발행합니다.
   * @param {string} type - 이벤트 타입
   * @param {any} event - 이벤트 데이터
   */
  emit(type, event) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[Event] ${type}`, event);
    }
    this.emitter.emit(type, event);
  }

  /**
   * 이벤트 핸들러를 등록합니다.
   * @param {string} type - 이벤트 타입
   * @param {Function} handler - 이벤트 핸들러
   */
  on(type, handler) {
    this.emitter.on(type, handler);
  }

  /**
   * 이벤트 핸들러를 제거합니다.
   * @param {string} type - 이벤트 타입
   * @param {Function} handler - 이벤트 핸들러
   */
  off(type, handler) {
    this.emitter.off(type, handler);
  }

  /**
   * 모든 이벤트 리스너를 제거합니다.
   */
  clear() {
    this.emitter.all.clear();
  }
}

// 싱글톤 인스턴스 생성
const eventBus = new EventBus();

export default eventBus;