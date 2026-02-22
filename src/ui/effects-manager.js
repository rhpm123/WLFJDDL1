/**
 * @fileoverview 게임 내 시각적 효과와 애니메이션을 관리하는 클래스
 * 차이점 발견, 오답 클릭, 게임 시작/종료 등에 대한 시각적 피드백을 제공합니다.
 */

import eventBus, { EVENTS } from '../core/event-bus';
import { BaseModule } from '../core/module-interface.js';
import { safeGetElement, createSafeElement } from '../utils/common.js';

/**
 * 게임 효과 관리자 클래스
 * 다양한 시각적 효과와 애니메이션을 처리합니다.
 */
export class EffectsManager extends BaseModule {
  /**
   * EffectsManager 생성자
   * @param {Object} config - 효과 설정 객체
   */
  constructor(config = {}) {
    super();
    this.config = {
      originalCanvasId: 'original-canvas',
      modifiedCanvasId: 'modified-canvas',
      originalOverlayId: 'original-overlay',
      modifiedOverlayId: 'modified-overlay',
      effectsContainerId: 'game-effects-container',
      hintDuration: 3000, // 힌트 표시 시간 (밀리초)
      ...config
    };
    
    this.elements = {
      originalCanvas: null,
      modifiedCanvas: null,
      originalOverlay: null,
      modifiedOverlay: null,
      effectsContainer: null
    };
    
    this.activeAnimations = [];
    this.eventSubscriptions = [];
    this.isInitialized = false;
  }

  /**
   * 모듈 초기화
   * @returns {Promise<void>}
   */
  async init() {
    if (this.isInitialized) return;
    
    try {
      // DOM 요소 참조 가져오기
      this.elements.originalCanvas = safeGetElement(this.config.originalCanvasId);
      this.elements.modifiedCanvas = safeGetElement(this.config.modifiedCanvasId);
      this.elements.originalOverlay = safeGetElement(this.config.originalOverlayId);
      this.elements.modifiedOverlay = safeGetElement(this.config.modifiedOverlayId);
      
      if (!this.elements.originalCanvas || !this.elements.modifiedCanvas) {
        throw new Error('Canvas elements not found');
      }
      
      // 효과 컨테이너 생성
      this.elements.effectsContainer = this.createEffectsContainer();
      
      // 이벤트 구독 설정
      this.setupEventSubscriptions();
      
      this.isInitialized = true;
      console.log('Effects Manager initialized');
    } catch (error) {
      console.error('Failed to initialize Effects Manager:', error);
      throw error;
    }
  }

  /**
   * 모듈 정리 및 리소스 해제
   * @returns {Promise<void>}
   */
  async dispose() {
    if (!this.isInitialized) return;
    
    // 활성 애니메이션 취소
    this.cancelAllAnimations();
    
    // 이벤트 구독 해제
    this.eventSubscriptions.forEach(subscription => {
      eventBus.off(subscription.event, subscription.handler);
    });
    this.eventSubscriptions = [];
    
    // 효과 컨테이너 제거
    if (this.elements.effectsContainer && this.elements.effectsContainer.parentNode) {
      this.elements.effectsContainer.parentNode.removeChild(this.elements.effectsContainer);
    }
    
    this.elements = {};
    this.isInitialized = false;
    console.log('Effects Manager disposed');
  }

  /**
   * 효과 컨테이너 생성
   * @returns {HTMLElement}
   */
  createEffectsContainer() {
    const container = safeGetElement(this.config.effectsContainerId) || createSafeElement('div', {
      id: this.config.effectsContainerId,
      className: 'game-effects-container'
    });
    
    document.body.appendChild(container);
    return container;
  }

  /**
   * 이벤트 구독 설정
   */
  setupEventSubscriptions() {
    // 차이점 발견 이벤트
    this.subscribeToEvent(EVENTS.DIFFERENCE_FOUND, this.handleDifferenceFound.bind(this));
    
    // 오답 클릭 이벤트
    this.subscribeToEvent(EVENTS.INCORRECT_CLICK, this.handleIncorrectClick.bind(this));
    
    // 힌트 관련 이벤트
    this.subscribeToEvent(EVENTS.HINT_REQUESTED, this.handleHintRequested.bind(this));
    this.subscribeToEvent(EVENTS.HINT_DEPLETED, this.showHintDepletedMessage.bind(this));
    
    // 게임 상태 이벤트
    this.subscribeToEvent(EVENTS.GAME_START, this.handleGameStart.bind(this));
    this.subscribeToEvent(EVENTS.GAME_RESTART, this.handleGameRestart.bind(this));
    this.subscribeToEvent(EVENTS.GAME_OVER, this.handleGameOver.bind(this));
    this.subscribeToEvent(EVENTS.GAME_WIN, this.handleGameWin.bind(this));
    this.subscribeToEvent(EVENTS.ALL_DIFFERENCES_FOUND, this.handleAllDifferencesFound.bind(this));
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
   * 차이점 발견 이벤트 처리
   * @param {Object} data - 이벤트 데이터
   */
  handleDifferenceFound(data) {
    // 발견 효과 표시
    this.showDiscoveryEffect(data.differenceId);
    
    // 점수 증가 효과 표시
    this.showScoreIncreaseEffect();
    
    // 진행 상황 업데이트 효과 표시
    this.showProgressUpdateEffect(data.found, data.total);
    
    // 모든 차이점 발견 시 전체 효과 표시
    if (data.found >= data.total) {
      this.showGlobalDiscoveryEffect();
    }
  }

  /**
   * 차이점 발견 효과 표시
   * @param {string|number} differenceId - 차이점 ID
   */
  showDiscoveryEffect(differenceId) {
    // 원본 및 수정 이미지 오버레이에 발견 효과 추가
    const originalOverlay = this.elements.originalOverlay;
    const modifiedOverlay = this.elements.modifiedOverlay;
    
    if (!originalOverlay || !modifiedOverlay) return;
    
    // 발견 마커 가져오기
    const originalMarkers = originalOverlay.querySelectorAll(`.difference-marker[data-id="${differenceId}"]`);
    const modifiedMarkers = modifiedOverlay.querySelectorAll(`.difference-marker[data-id="${differenceId}"]`);
    
    // 발견 효과 클래스 추가
    [...originalMarkers, ...modifiedMarkers].forEach(marker => {
      marker.classList.add('found');
      
      // 펄스 애니메이션 효과 추가
      marker.style.animation = 'marker-pulse 0.5s ease-out 3';
      
      // 애니메이션 완료 후 클래스 조정
      const animationEndHandler = () => {
        marker.style.animation = '';
        marker.classList.add('permanently-visible');
        marker.removeEventListener('animationend', animationEndHandler);
      };
      
      marker.addEventListener('animationend', animationEndHandler);
    });
  }

  /**
   * 모든 차이점 발견 시 전체 화면 효과
   */
  showGlobalDiscoveryEffect() {
    const container = this.elements.effectsContainer;
    if (!container) return;
    
    // 전체 화면 효과 요소 생성
    const flashEffect = createSafeElement('div', {
      className: 'global-effect discovery-flash'
    });
    
    container.appendChild(flashEffect);
    
    // 효과 애니메이션 완료 후 제거
    setTimeout(() => {
      if (flashEffect.parentNode) {
        flashEffect.parentNode.removeChild(flashEffect);
      }
    }, 1000);
    
    // 효과음 재생 (필요 시 구현)
    // this.playSound('all-differences-found');
  }

  /**
   * 점수 증가 효과 표시
   */
  showScoreIncreaseEffect() {
    const container = this.elements.effectsContainer;
    if (!container) return;
    
    // 점수 증가 효과 요소 생성
    const scoreEffect = createSafeElement('div', {
      className: 'score-increase-effect',
      textContent: '+100',
      style: {
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%) scale(0)',
        fontSize: '2rem',
        fontWeight: 'bold',
        color: '#4CAF50',
        textShadow: '0 0 10px rgba(76, 175, 80, 0.7)',
        opacity: '0',
        transition: 'all 0.5s ease-out',
        zIndex: '100',
        pointerEvents: 'none'
      }
    });
    
    container.appendChild(scoreEffect);
    
    // 애니메이션 시작
    setTimeout(() => {
      scoreEffect.style.transform = 'translate(-50%, -80%) scale(1.5)';
      scoreEffect.style.opacity = '1';
    }, 10);
    
    // 애니메이션 종료 후 제거
    setTimeout(() => {
      scoreEffect.style.opacity = '0';
      scoreEffect.style.transform = 'translate(-50%, -120%) scale(1)';
      
      setTimeout(() => {
        if (scoreEffect.parentNode) {
          scoreEffect.parentNode.removeChild(scoreEffect);
        }
      }, 500);
    }, 1000);
  }

  /**
   * 진행 상황 업데이트 효과 표시
   * @param {number} found - 발견한 차이점 수
   * @param {number} total - 전체 차이점 수
   */
  showProgressUpdateEffect(found, total) {
    // 발견한 차이점 표시기 애니메이션
    const differencesElement = document.querySelector('.status-item.differences .value');
    if (!differencesElement) return;
    
    // 원래 스타일 저장
    const originalColor = differencesElement.style.color;
    const originalTransform = differencesElement.style.transform;
    
    // 애니메이션 효과 적용
    differencesElement.style.color = '#4CAF50';
    differencesElement.style.transform = 'scale(1.2)';
    differencesElement.style.transition = 'all 0.3s ease-out';
    
    // 원래 스타일로 복원
    setTimeout(() => {
      differencesElement.style.color = originalColor;
      differencesElement.style.transform = originalTransform;
      
      setTimeout(() => {
        differencesElement.style.transition = '';
      }, 300);
    }, 500);
  }

  /**
   * 오답 클릭 이벤트 처리
   * @param {Object} data - 이벤트 데이터
   */
  handleIncorrectClick(data) {
    // 오답 효과 표시
    this.showIncorrectClickEffect(data.x, data.y, data.canvasType);
    
    // 화면 흔들림 효과 표시
    this.showScreenShakeEffect();
  }

  /**
   * 오답 클릭 효과 표시
   * @param {number} x - 클릭 X 좌표
   * @param {number} y - 클릭 Y 좌표
   * @param {string} canvasType - 캔버스 유형
   */
  showIncorrectClickEffect(x, y, canvasType) {
    const overlay = canvasType === 'original' 
      ? this.elements.originalOverlay 
      : this.elements.modifiedOverlay;
    
    if (!overlay) return;
    
    // 효과 마커 요소 생성
    const effectMarker = createSafeElement('div', {
      className: 'effect-marker incorrect-click'
    });
    
    // X 표시 생성
    const xMarkSpan1 = createSafeElement('span');
    const xMarkSpan2 = createSafeElement('span');
    
    effectMarker.appendChild(xMarkSpan1);
    effectMarker.appendChild(xMarkSpan2);
    
    // 효과 위치 설정
    effectMarker.style.left = `${x - 15}px`;
    effectMarker.style.top = `${y - 15}px`;
    
    // 오버레이에 효과 추가
    overlay.appendChild(effectMarker);
    
    // 애니메이션 후 요소 제거
    setTimeout(() => {
      if (effectMarker.parentNode) {
        effectMarker.style.opacity = '0';
        
        setTimeout(() => {
          if (effectMarker.parentNode) {
            effectMarker.parentNode.removeChild(effectMarker);
          }
        }, 300);
      }
    }, 800);
    
    // 효과음 재생 (필요 시 구현)
    // this.playSound('incorrect-click');
  }

  /**
   * 화면 흔들림 효과 표시
   * @param {number} duration - 효과 지속 시간 (밀리초)
   * @param {number} intensity - 효과 강도
   */
  showScreenShakeEffect(duration = 100, intensity = 3) {
    const gameArea = document.querySelector('.game-area');
    if (!gameArea) return;
    
    // 원래 스타일 저장
    const originalTransform = gameArea.style.transform || '';
    const originalTransition = gameArea.style.transition || '';
    
    // 랜덤 위치 생성 함수
    const randomOffset = () => (Math.random() - 0.5) * intensity * 2;
    
    // 애니메이션 프레임 요청 ID
    let frameId = null;
    let startTime = null;
    
    // 애니메이션 함수
    const animate = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      
      if (elapsed < duration) {
        const offsetX = randomOffset();
        const offsetY = randomOffset();
        gameArea.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
        frameId = requestAnimationFrame(animate);
      } else {
        // 원래 상태로 복원
        gameArea.style.transform = originalTransform;
        gameArea.style.transition = originalTransition;
        
        // 애니메이션 ID 삭제
        this.activeAnimations = this.activeAnimations.filter(id => id !== frameId);
      }
    };
    
    // 애니메이션 시작
    frameId = requestAnimationFrame(animate);
    
    // 활성 애니메이션 목록에 추가
    this.activeAnimations.push(frameId);
  }

  /**
   * 힌트 요청 이벤트 처리
   * @param {Object} data - 이벤트 데이터
   */
  handleHintRequested(data) {
    // 힌트 이용 가능 여부 확인
    if (data.available === false) {
      this.showHintDepletedMessage();
      return;
    }
    
    // 힌트 데이터 검증
    if (!data.hintData || !data.hintData.regions) {
      console.warn('Invalid hint data received');
      return;
    }
    
    // 힌트 효과 표시
    this.showHintEffect(data.hintData);
    
    // 효과음 재생 (필요 시 구현)
    // this.playSound('hint');
  }

  /**
   * 힌트 소진 메시지 표시
   */
  showHintDepletedMessage() {
    const container = this.elements.effectsContainer;
    if (!container) return;
    
    // 힌트 소진 메시지 요소 생성
    const messageElement = createSafeElement('div', {
      className: 'hint-depleted-message',
      innerHTML: '<i class="fas fa-exclamation-triangle"></i> 힌트를 모두 사용했습니다!'
    });
    
    container.appendChild(messageElement);
    
    // 메시지 표시 애니메이션
    messageElement.style.animation = 'fadeInOut 2s ease-in-out';
    
    // 애니메이션 종료 후 제거
    messageElement.addEventListener('animationend', () => {
      if (messageElement.parentNode) {
        messageElement.parentNode.removeChild(messageElement);
      }
    });
    
    // 효과음 재생 (필요 시 구현)
    // this.playSound('hint-depleted');
  }

  /**
   * 힌트 효과 표시
   * @param {Object} data - 힌트 데이터
   */
  showHintEffect(data) {
    // 힌트 렌더링
    this.renderHint(data);
  }

  /**
   * 힌트 렌더링
   * @param {Object} hintData - 힌트 데이터
   */
  renderHint(hintData) {
    const { regions } = hintData;
    
    // 각 영역에 힌트 표시
    regions.forEach(region => {
      this.showHintMarker(region, 'original');
      this.showHintMarker(region, 'modified');
    });
  }

  /**
   * 힌트 마커 표시
   * @param {Object} region - 영역 데이터
   * @param {string} canvasType - 캔버스 유형
   */
  showHintMarker(region, canvasType) {
    const overlay = canvasType === 'original' 
      ? this.elements.originalOverlay 
      : this.elements.modifiedOverlay;
    
    if (!overlay) return;
    
    // 힌트 마커 요소 생성
    const hintMarker = createSafeElement('div', {
      className: 'hint-marker'
    });
    
    // 마커 위치 및 크기 설정
    if (region.type === 'boundingBox') {
      hintMarker.style.left = `${region.x}px`;
      hintMarker.style.top = `${region.y}px`;
      hintMarker.style.width = `${region.width}px`;
      hintMarker.style.height = `${region.height}px`;
    } else if (region.type === 'circle') {
      hintMarker.style.left = `${region.x - region.radius}px`;
      hintMarker.style.top = `${region.y - region.radius}px`;
      hintMarker.style.width = `${region.radius * 2}px`;
      hintMarker.style.height = `${region.radius * 2}px`;
      hintMarker.style.borderRadius = '50%';
    }
    
    // 힌트 펄스 애니메이션 적용
    hintMarker.style.animation = 'hint-pulse 2s infinite';
    
    // 오버레이에 마커 추가
    overlay.appendChild(hintMarker);
    
    // 힌트 제거 타이머 설정
    setTimeout(() => {
      if (hintMarker.parentNode) {
        hintMarker.style.opacity = '0';
        hintMarker.style.transition = 'opacity 0.5s ease-out';
        
        setTimeout(() => {
          if (hintMarker.parentNode) {
            hintMarker.parentNode.removeChild(hintMarker);
          }
        }, 500);
      }
    }, this.config.hintDuration);
  }

  /**
   * 게임 시작 이벤트 처리
   * @param {Object} data - 이벤트 데이터
   */
  handleGameStart(data) {
    // 게임 시작 효과 표시
    this.showGameStartEffect();
    
    // 모든 오버레이 초기화
    this.clearOverlays();
  }

  /**
   * 게임 시작 효과 표시
   */
  showGameStartEffect() {
    const container = this.elements.effectsContainer;
    if (!container) return;
    
    // 시작 메시지 요소 생성
    const messageElement = createSafeElement('div', {
      className: 'game-start-message',
      innerHTML: '<div class="countdown">3</div>'
    });
    
    container.appendChild(messageElement);
    
    const countdownElement = messageElement.querySelector('.countdown');
    let count = 3;
    
    // 카운트다운 애니메이션
    const countdownInterval = setInterval(() => {
      count--;
      
      if (count > 0) {
        countdownElement.textContent = count;
        countdownElement.style.animation = 'none';
        void countdownElement.offsetWidth; // 리플로우 트리거
        countdownElement.style.animation = 'countdown 1s ease-in-out';
      } else {
        clearInterval(countdownInterval);
        countdownElement.textContent = '시작!';
        countdownElement.style.color = '#4CAF50';
        countdownElement.style.animation = 'countdown 0.5s ease-in-out';
        
        setTimeout(() => {
          if (messageElement.parentNode) {
            messageElement.parentNode.removeChild(messageElement);
          }
        }, 1000);
      }
    }, 1000);
  }

  /**
   * 게임 재시작 이벤트 처리
   * @param {Object} data - 이벤트 데이터
   */
  handleGameRestart(data) {
    // 재시작 효과 표시
    this.showGameRestartEffect();
    
    // 모든 오버레이 초기화
    this.clearOverlays();
  }

  /**
   * 게임 재시작 효과 표시
   */
  showGameRestartEffect() {
    const container = this.elements.effectsContainer;
    if (!container) return;
    
    // 재시작 메시지 요소 생성
    const messageElement = createSafeElement('div', {
      className: 'game-restart-message',
      innerHTML: '<div class="restart-text">게임을 재시작합니다...</div>'
    });
    
    container.appendChild(messageElement);
    
    // 메시지 표시 애니메이션
    messageElement.style.animation = 'fadeInOut 1.5s ease-in-out';
    
    // 애니메이션 종료 후 제거
    messageElement.addEventListener('animationend', () => {
      if (messageElement.parentNode) {
        messageElement.parentNode.removeChild(messageElement);
      }
    });
    
    // 효과음 재생 (필요 시 구현)
    // this.playSound('restart');
  }

  /**
   * 게임 오버 이벤트 처리
   * @param {Object} data - 이벤트 데이터
   */
  handleGameOver(data) {
    // 게임 오버 효과 표시
    this.showGameOverEffect();
  }

  /**
   * 게임 오버 효과 표시
   */
  showGameOverEffect() {
    const container = this.elements.effectsContainer;
    if (!container) return;
    
    // 게임 오버 메시지 요소 생성
    const overlayElement = createSafeElement('div', {
      className: 'game-result-overlay game-over',
      innerHTML: `
        <div class="result-content">
          <h2>시간 초과!</h2>
          <p>모든 차이점을 찾지 못했습니다.</p>
          <button class="result-action">다시 도전하기</button>
        </div>
      `
    });
    
    container.appendChild(overlayElement);
    
    // 다시 시작 버튼 이벤트 연결
    const restartButton = overlayElement.querySelector('.result-action');
    if (restartButton) {
      restartButton.addEventListener('click', () => {
        overlayElement.parentNode.removeChild(overlayElement);
        eventBus.emit(EVENTS.GAME_RESTART);
      });
    }
    
    // 효과음 재생 (필요 시 구현)
    // this.playSound('game-over');
  }

  /**
   * 게임 승리 이벤트 처리
   * @param {Object} data - 이벤트 데이터
   */
  handleGameWin(data) {
    // 승리 효과 표시
    this.showGameWinEffect(data);
  }

  /**
   * 게임 승리 효과 표시
   * @param {Object} data - 승리 데이터
   */
  showGameWinEffect(data) {
    const container = this.elements.effectsContainer;
    if (!container) return;
    
    // 승리 메시지 요소 생성
    const overlayElement = createSafeElement('div', {
      className: 'game-result-overlay game-win',
      innerHTML: `
        <div class="result-content">
          <h2>축하합니다!</h2>
          <p>모든 차이점을 찾았습니다!</p>
          <p>최종 점수: <span class="final-score">${data.score || 0}</span></p>
          <p>소요 시간: <span class="final-time">${data.time || '00:00'}</span></p>
          <button class="result-action">다음 레벨</button>
        </div>
      `
    });
    
    container.appendChild(overlayElement);
    
    // 다음 레벨 버튼 이벤트 연결
    const nextButton = overlayElement.querySelector('.result-action');
    if (nextButton) {
      nextButton.addEventListener('click', () => {
        overlayElement.parentNode.removeChild(overlayElement);
        eventBus.emit(EVENTS.GAME_RESTART);
      });
    }
    
    // 폭죽 효과 생성
    this.createConfetti(100); // 100개의 폭죽 생성
    
    // 효과음 재생 (필요 시 구현)
    // this.playSound('game-win');
  }

  /**
   * 폭죽 효과 생성
   * @param {number} count - 폭죽 개수
   */
  createConfetti(count) {
    const container = this.elements.effectsContainer;
    if (!container) return;
    
    for (let i = 0; i < count; i++) {
      const confetti = createSafeElement('div', {
        className: 'confetti',
        style: {
          backgroundColor: this.getRandomConfettiColor(),
          left: `${Math.random() * 100}%`,
          width: `${Math.random() * 10 + 5}px`,
          height: `${Math.random() * 10 + 5}px`,
          opacity: Math.random(),
          transform: `rotate(${Math.random() * 360}deg)`,
          animation: `fall ${Math.random() * 3 + 2}s linear forwards`
        }
      });
      
      container.appendChild(confetti);
      
      // 애니메이션 종료 후 제거
      confetti.addEventListener('animationend', () => {
        if (confetti.parentNode) {
          confetti.parentNode.removeChild(confetti);
        }
      });
    }
  }

  /**
   * 랜덤 폭죽 색상 생성
   * @returns {string} - 색상 코드
   */
  getRandomConfettiColor() {
    const colors = [
      '#f44336', '#e91e63', '#9c27b0', '#673ab7', '#3f51b5',
      '#2196f3', '#03a9f4', '#00bcd4', '#009688', '#4caf50',
      '#8bc34a', '#cddc39', '#ffeb3b', '#ffc107', '#ff9800'
    ];
    
    return colors[Math.floor(Math.random() * colors.length)];
  }

  /**
   * 모든 차이점 발견 이벤트 처리
   * @param {Object} data - 이벤트 데이터
   */
  handleAllDifferencesFound(data) {
    // 모든 차이점 발견 효과 표시
    this.showAllDifferencesFoundEffect();
  }

  /**
   * 모든 차이점 발견 효과 표시
   */
  showAllDifferencesFoundEffect() {
    const container = this.elements.effectsContainer;
    if (!container) return;
    
    // 모든 차이점 발견 메시지 요소 생성
    const messageElement = createSafeElement('div', {
      className: 'all-differences-found-message',
      innerHTML: '<div class="message-text">모든 차이점을 발견했습니다!</div>'
    });
    
    container.appendChild(messageElement);
    
    // 메시지 표시 애니메이션
    messageElement.style.animation = 'fadeInOut 2s ease-in-out';
    
    // 애니메이션 종료 후 제거
    messageElement.addEventListener('animationend', () => {
      if (messageElement.parentNode) {
        messageElement.parentNode.removeChild(messageElement);
      }
    });
    
    // 효과음 재생 (필요 시 구현)
    // this.playSound('all-differences-found');
  }

  /**
   * 오버레이 초기화
   */
  clearOverlays() {
    if (this.elements.originalOverlay) {
      this.elements.originalOverlay.innerHTML = '';
    }
    
    if (this.elements.modifiedOverlay) {
      this.elements.modifiedOverlay.innerHTML = '';
    }
  }

  /**
   * 모든 애니메이션 취소
   */
  cancelAllAnimations() {
    // 진행 중인 모든 애니메이션 프레임 취소
    this.activeAnimations.forEach(frameId => {
      cancelAnimationFrame(frameId);
    });
    
    this.activeAnimations = [];
  }
} 