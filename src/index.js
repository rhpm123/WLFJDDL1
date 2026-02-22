/**
 * 애플리케이션 진입점
 * 
 * 애플리케이션을 초기화하고 모듈식 아키텍처 기반의 모듈들을 로드합니다.
 */
// 코어 모듈 임포트
import eventBus, { EVENTS } from './core/event-bus';
import stateManager, { GAME_STATUS } from './core/state-manager';
import moduleLoader from './core/module-loader';
import dependencyInjector from './core/dependency-injector';
import serviceQueue from './core/service-queue';

// CSS 임포트
import '../css/theme.css';
import '../css/style.css';
import '../css/components.css';
import '../css/utilities.css';
import '../css/accessibility.css';
import '../css/game.css';

// 유틸리티 모듈 임포트
import fileSizeMonitor from './utils/file-size-monitor';

// UI 모듈 임포트
import { UIManager } from './ui/ui-manager';
import { InteractionHandler } from './ui/interaction-handler';
import { EffectsManager } from './ui/effects-manager';
import { AuthManager } from './ui/auth-manager';

// 애플리케이션 상태 초기화
async function initializeApp() {
  console.log('🎮 틀린그림찾기 게임 초기화 중...');

  try {
    // 모듈 로더에 코어 모듈 등록
    registerCoreModules();

    // UI 모듈 등록
    registerUIModules();

    // 의존성 주입 시스템 설정
    configureInjector();

    // 모듈 초기화
    await moduleLoader.initialize();
    console.log('모듈 초기화 완료!');

    // 저장된 상태가 있으면 로드
    const stateLoaded = stateManager.loadStateFromStorage();
    if (!stateLoaded) {
      console.log('저장된 상태가 없거나 로드할 수 없습니다. 새 게임을 시작합니다.');
    }

    // 기본 이벤트 리스너 등록
    registerEventListeners();

    // 게임 초기화 이벤트 발행
    eventBus.emit(EVENTS.GAME_INIT, {
      timestamp: Date.now(),
      gameStatus: stateManager.getState('game.status')
    });

    console.log('게임 초기화 완료!');
  } catch (error) {
    console.error('게임 초기화 중 오류 발생:', error);
    eventBus.emit(EVENTS.UI_UPDATE, { message: '초기화 오류' });
  }
}

/**
 * 코어 모듈을 모듈 로더에 등록합니다.
 */
function registerCoreModules() {
  // 상태 관리 모듈 등록
  moduleLoader.register('stateManager', stateManager);

  // 이벤트 버스 래퍼 모듈 생성 및 등록
  const eventBusModule = {
    name: 'eventBus',
    status: 'ready',
    isReady: () => true,
    getStatus: () => 'ready',
    init: () => Promise.resolve(),
    destroy: () => Promise.resolve(),
    // 이벤트 버스 원본 참조
    bus: eventBus,
    // 이벤트 버스 메서드
    on: eventBus.on.bind(eventBus),
    off: eventBus.off.bind(eventBus),
    emit: eventBus.emit.bind(eventBus),
    // 상수 참조
    EVENTS: EVENTS,
  };
  moduleLoader.register('eventBus', eventBusModule);

  // 의존성 주입 모듈 등록
  moduleLoader.register('dependencyInjector', dependencyInjector);

  // 서비스 큐 모듈 등록
  moduleLoader.register('serviceQueue', serviceQueue);

  // 파일 크기 모니터 모듈 등록
  moduleLoader.register('fileSizeMonitor', fileSizeMonitor);

  console.log('코어 모듈 등록 완료');
}

/**
 * UI 모듈을 모듈 로더에 등록합니다.
 */
function registerUIModules() {
  // UI 관리자 모듈 생성 및 등록
  const uiManager = new UIManager({
    rootElementId: 'game-container',
    controlsElementId: 'game-controls',
    statusElementId: 'game-status',
    uiTheme: 'light'
  });
  moduleLoader.register('uiManager', uiManager);

  // 인증 관리자 모듈 생성 및 등록
  const authManager = new AuthManager();
  moduleLoader.register('authManager', authManager);

  // 인터랙션 핸들러 모듈 생성 및 등록
  const interactionHandler = new InteractionHandler({
    originalCanvasId: 'original-canvas',
    modifiedCanvasId: 'modified-canvas',
    originalOverlayId: 'original-overlay',
    modifiedOverlayId: 'modified-overlay'
  });
  moduleLoader.register('interactionHandler', interactionHandler);

  // 효과 관리자 모듈 생성 및 등록
  const effectsManager = new EffectsManager({
    originalOverlayId: 'original-overlay',
    modifiedOverlayId: 'modified-overlay',
    globalEffectsContainerId: 'game-effects-container',
    hintMaxPerGame: 3
  });
  moduleLoader.register('effectsManager', effectsManager);

  console.log('UI 모듈 등록 완료');
}

/**
 * 의존성 주입 시스템을 설정합니다.
 */
function configureInjector() {
  // 핵심 서비스 등록
  dependencyInjector.register('eventBus', eventBus);
  dependencyInjector.register('stateManager', stateManager);
  dependencyInjector.register('serviceQueue', serviceQueue);
  dependencyInjector.register('EVENTS', EVENTS);
  dependencyInjector.register('GAME_STATUS', GAME_STATUS);

  // 유틸리티 서비스 등록
  dependencyInjector.register('fileSizeMonitor', fileSizeMonitor);

  console.log('의존성 주입 시스템 설정 완료');
}

/**
 * 기본 이벤트 리스너를 등록합니다.
 */
function registerEventListeners() {
  // 게임 상태 변경 감지
  eventBus.on(EVENTS.GAME_START, () => {
    stateManager.setState('game.status', GAME_STATUS.PLAYING, EVENTS.UI_UPDATE);
    console.log('게임 시작됨!');
  });

  eventBus.on(EVENTS.GAME_PAUSE, () => {
    stateManager.setState('game.status', GAME_STATUS.PAUSED, EVENTS.UI_UPDATE);
    console.log('게임 일시정지됨');
  });

  eventBus.on(EVENTS.GAME_END, (data) => {
    stateManager.setState('game.status', GAME_STATUS.COMPLETED, EVENTS.UI_UPDATE);
    console.log('게임 종료됨:', data);
  });

  eventBus.on(EVENTS.GAME_RESET, () => {
    console.log('게임 상태 초기화됨');
  });

  // 특정 간격으로 현재 상태를 저장
  setInterval(() => {
    if (stateManager.getState('game.status') === GAME_STATUS.PLAYING) {
      stateManager.saveStateToStorage();
    }
  }, 30000); // 30초마다 저장
}

// 초기화는 DOM이 로드된 후에 실행
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeApp);
} else {
  initializeApp();
}

// 개발 환경에서는 디버깅을 위해 전역 객체로 노출
if (process.env.NODE_ENV !== 'production') {
  window.DEBUG = {
    stateManager,
    eventBus,
    EVENTS,
    GAME_STATUS,
    moduleLoader,
    dependencyInjector,
    serviceQueue,
    fileSizeMonitor,
  };
}