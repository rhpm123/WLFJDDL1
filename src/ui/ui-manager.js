/**
 * @fileoverview 게임 UI 요소 관리 및 상호작용을 담당하는 클래스
 * 이 클래스는 게임의 모든 UI 요소를 관리하고, 상태 변경 시 UI를 업데이트하는 역할을 합니다.
 */

import eventBus, { EVENTS } from '../core/event-bus';
import { BaseModule } from '../core/module-interface.js';
import { safeGetElement, debounce } from '../utils/common.js';

/**
 * 게임 UI 관리자 클래스
 * 사용자 인터페이스 요소 생성, 관리 및 이벤트 처리를 담당합니다.
 */
export class UIManager extends BaseModule {
  /**
   * UIManager 생성자
   * @param {Object} config - UI 설정 객체
   */
  constructor(config = {}) {
    super();
    this.config = {
      rootElementId: 'game-container',
      ...config
    };

    this.elements = {};
    this.isInitialized = false;
    this.eventSubscriptions = [];
  }

  /**
   * 모듈 초기화
   * @returns {Promise<void>}
   */
  async init() {
    if (this.isInitialized) return;

    try {
      // 기존 HTML 구조에 바인딩
      this.bindUIElements();
      this.setupEventListeners();

      this.isInitialized = true;
      console.log('UI Manager initialized');
    } catch (error) {
      console.error('Failed to initialize UI Manager:', error);
      throw error;
    }
  }

  /**
   * 모듈 정리 및 리소스 해제
   * @returns {Promise<void>}
   */
  async dispose() {
    if (!this.isInitialized) return;

    // 이벤트 구독 해제
    this.eventSubscriptions.forEach(subscription => {
      eventBus.off(subscription.event, subscription.handler);
    });
    this.eventSubscriptions = [];

    this.elements = {};
    this.isInitialized = false;
    console.log('UI Manager disposed');
  }

  /**
   * UI 요소 바인딩
   */
  bindUIElements() {
    this.elements.root = safeGetElement(`#${this.config.rootElementId}`);

    // Status Indicators
    this.elements.timer = safeGetElement('#game-timer');
    this.elements.score = document.querySelector('.status-item:nth-child(2) .status-value'); // Score value
    this.elements.foundDifferences = safeGetElement('#progress-text');

    // Controls
    this.elements.hintButton = safeGetElement('#hint-button');
    this.elements.restartButton = safeGetElement('#restart-button');
    this.elements.themeToggle = safeGetElement('#theme-toggle');
    this.elements.logoutButton = safeGetElement('#logout-button');
    this.elements.nextGameButton = safeGetElement('#next-game-button');

    // Overlays
    this.elements.loadingOverlay = safeGetElement('#loading-overlay');
    this.elements.gameCompletedMessage = safeGetElement('#game-completed-message');

    // Bind Click Events
    if (this.elements.hintButton) {
      this.elements.hintButton.onclick = () => this.handleControlButtonClick('hint');
    }
    if (this.elements.restartButton) {
      this.elements.restartButton.onclick = () => this.handleControlButtonClick('restart');
    }
    if (this.elements.themeToggle) {
      this.elements.themeToggle.onclick = () => this.toggleTheme();
    }
    if (this.elements.logoutButton) {
      this.elements.logoutButton.onclick = () => this.handleLogout();
    }
    if (this.elements.nextGameButton) {
      this.elements.nextGameButton.onclick = () => this.handleControlButtonClick('restart'); // Temporary logic
    }
  }

  /**
   * 게임 컨트롤 버튼 클릭 처리
   * @param {string} action - 버튼 액션 유형
   */
  handleControlButtonClick(action) {
    switch (action) {
      case 'restart':
        eventBus.emit(EVENTS.GAME_RESTART);
        this.hideGameResult();
        break;
      case 'hint':
        eventBus.emit(EVENTS.HINT_REQUESTED);
        break;
      default:
        console.warn(`Unknown control action: ${action}`);
    }
  }

  handleLogout() {
    // 로그아웃 로직 (임시)
    window.location.reload();
  }

  toggleTheme() {
    // 테마 토글 로직 (임시)
    // 실제 구현은 CSS 변수 조작 필요
    console.log('Theme toggle clicked');
  }

  /**
   * 이벤트 리스너 설정
   */
  setupEventListeners() {
    // 창 크기 변경 시 UI 조정
    const handleResize = debounce(() => this.adjustUIForScreenSize(), 200);
    window.addEventListener('resize', handleResize);

    // 게임 상태 변경 이벤트 구독
    this.subscribeToEvent(EVENTS.TIMER_UPDATED, this.updateTimerDisplay.bind(this));
    this.subscribeToEvent(EVENTS.SCORE_UPDATED, this.updateScoreDisplay.bind(this));
    this.subscribeToEvent(EVENTS.DIFFERENCES_UPDATED, this.updateDifferencesDisplay.bind(this));
    this.subscribeToEvent(EVENTS.GAME_OVER, this.handleGameOver.bind(this));
    this.subscribeToEvent(EVENTS.GAME_WIN, this.handleGameWin.bind(this));

    // 초기 사이즈 조정
    this.adjustUIForScreenSize();
  }

  /**
   * 이벤트 구독 및 관리
   * @param {string} event - 이벤트 이름
   * @param {Function} handler - 이벤트 핸들러
   */
  subscribeToEvent(event, handler) {
    eventBus.on(event, handler);
    this.eventSubscriptions.push({ event, handler });
  }

  /**
   * 화면 크기에 따른 UI 조정
   */
  adjustUIForScreenSize() {
    const width = window.innerWidth;
    // 캔버스 크기 조정 이벤트 발행
    eventBus.emit(EVENTS.UI_RESIZE_REQUESTED, { width, height: window.innerHeight });
  }

  /**
   * 타이머 표시 업데이트
   * @param {Object} data - 타이머 데이터
   */
  updateTimerDisplay(data) {
    if (!this.elements.timer) return;

    const { minutes, seconds } = data;
    const formattedTime = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    this.elements.timer.textContent = formattedTime;
  }

  /**
   * 점수 표시 업데이트
   * @param {Object} data - 점수 데이터
   */
  updateScoreDisplay(data) {
    if (!this.elements.score) return;
    this.elements.score.textContent = data.score.toString();
  }

  /**
   * 발견한 차이점 표시 업데이트
   * @param {Object} data - 차이점 데이터
   */
  updateDifferencesDisplay(data) {
    if (!this.elements.foundDifferences) return;
    const { found, total } = data;
    this.elements.foundDifferences.textContent = `${found}/${total}`;
  }

  /**
   * 게임 오버 처리
   * @param {Object} data - 게임 오버 데이터
   */
  handleGameOver(data) {
    this.showGameResult('game-over', data);
    if (this.elements.hintButton) this.elements.hintButton.disabled = true;
  }

  /**
   * 게임 승리 처리
   * @param {Object} data - 승리 데이터
   */
  handleGameWin(data) {
    this.showGameResult('win', data);
    if (this.elements.hintButton) this.elements.hintButton.disabled = true;
  }

  /**
   * 게임 결과 표시 (승리 또는 패배)
   * @param {string} resultType - 결과 유형 ('win' 또는 'game-over')
   * @param {Object} data - 결과 데이터
   */
  showGameResult(resultType, data) {
    if (!this.elements.gameCompletedMessage) return;

    const title = this.elements.gameCompletedMessage.querySelector('h2');
    const message = this.elements.gameCompletedMessage.querySelector('p');

    if (resultType === 'win') {
      title.textContent = 'Level Complete!';
      title.style.color = 'var(--color-secondary)';
      message.textContent = `You found all differences! Score: ${data.score}`;
    } else {
      title.textContent = 'Game Over';
      title.style.color = 'var(--color-accent)';
      message.textContent = 'Time is up! Try again.';
    }

    this.elements.gameCompletedMessage.style.display = 'block';
  }

  hideGameResult() {
    if (this.elements.gameCompletedMessage) {
      this.elements.gameCompletedMessage.style.display = 'none';
    }
    if (this.elements.hintButton) {
      this.elements.hintButton.disabled = false;
    }
  }
}