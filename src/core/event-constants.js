/**
 * @fileoverview 게임 내 모든 이벤트 상수 정의
 * 모듈 간 통신에 사용되는 이벤트 이름을 중앙에서 관리하여 일관성 유지
 */

/**
 * 게임 이벤트 상수
 * @const {Object}
 */
export const EVENTS = {
  // 게임 상태 관련 이벤트
  GAME_START: 'game:start',
  GAME_RESTART: 'game:restart',
  GAME_PAUSE: 'game:pause',
  GAME_RESUME: 'game:resume',
  GAME_OVER: 'game:over',
  GAME_WIN: 'game:win',
  
  // 이미지 관련 이벤트
  IMAGES_LOADED: 'images:loaded',
  IMAGE_LOAD_ERROR: 'images:load_error',
  
  // 차이점 관련 이벤트
  DIFFERENCES_LOADED: 'differences:loaded',
  DIFFERENCE_FOUND: 'differences:found',
  ALL_DIFFERENCES_FOUND: 'differences:all_found',
  INCORRECT_CLICK: 'differences:incorrect_click',
  DIFFERENCES_UPDATED: 'differences:updated',
  
  // UI 관련 이벤트
  UI_RESIZE_REQUESTED: 'ui:resize_requested',
  UI_READY: 'ui:ready',
  UI_ERROR: 'ui:error',
  
  // 게임 데이터 관련 이벤트
  SCORE_UPDATED: 'game:score_updated',
  TIMER_UPDATED: 'game:timer_updated',
  
  // 힌트 관련 이벤트
  HINT_REQUESTED: 'hint:requested',
  HINT_AVAILABLE: 'hint:available',
  HINT_USED: 'hint:used',
  HINT_DEPLETED: 'hint:depleted',
  
  // 사용자 설정 관련 이벤트
  SETTINGS_CHANGED: 'settings:changed',
  THEME_CHANGED: 'settings:theme_changed',
  
  // 캔버스 관련 이벤트
  CANVAS_CLICK: 'canvas:click',
  CANVAS_RENDERED: 'canvas:rendered',
  CANVAS_ZOOM_CHANGED: 'canvas:zoom_changed',
  
  // 애니메이션 관련 이벤트
  ANIMATION_START: 'animation:start',
  ANIMATION_COMPLETE: 'animation:complete',
  ANIMATION_CANCEL: 'animation:cancel',
  
  // 모듈 관련 이벤트
  MODULE_INITIALIZED: 'module:initialized',
  MODULE_ERROR: 'module:error'
}; 