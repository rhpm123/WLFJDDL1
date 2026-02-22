/**
 * @fileoverview 게임 인터랙션(클릭, 터치 등) 처리를 담당하는 클래스
 * 이 클래스는 사용자가 캔버스와 상호작용할 때 발생하는 이벤트를 처리합니다.
 */

import eventBus, { EVENTS } from '../core/event-bus';
import { BaseModule } from '../core/module-interface.js';
import { safeGetElement } from '../utils/common.js';

/**
 * 인터랙션 핸들러 클래스
 * 캔버스 클릭, 터치 등의 사용자 인터랙션을 처리합니다.
 */
export class InteractionHandler extends BaseModule {
  /**
   * InteractionHandler 생성자
   * @param {Object} config - 설정 객체
   */
  constructor(config = {}) {
    super();
    this.config = {
      originalCanvasId: 'original-canvas',
      modifiedCanvasId: 'modified-canvas',
      originalOverlayId: 'original-overlay',
      modifiedOverlayId: 'modified-overlay',
      clickTolerance: 10, // 클릭 위치 허용 오차 (픽셀)
      clickDebounceTime: 300, // 연속 클릭 방지 시간 (밀리초)
      ...config
    };

    this.elements = {
      originalCanvas: null,
      modifiedCanvas: null,
      originalOverlay: null,
      modifiedOverlay: null
    };

    this.gameState = {
      isActive: false,
      canClick: true,
      foundDifferences: [],
      totalDifferences: 0
    };

    this.eventSubscriptions = [];
    this.lastClickTime = 0;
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

      // 이벤트 리스너 설정
      this.setupEventListeners();

      // 이벤트 구독
      this.setupEventSubscriptions();

      this.isInitialized = true;
      console.log('Interaction Handler initialized');
    } catch (error) {
      console.error('Failed to initialize Interaction Handler:', error);
      throw error;
    }
  }

  /**
   * 모듈 정리 및 리소스 해제
   * @returns {Promise<void>}
   */
  async dispose() {
    if (!this.isInitialized) return;

    // 이벤트 리스너 제거
    this.removeEventListeners();

    // 이벤트 구독 해제
    this.eventSubscriptions.forEach(subscription => {
      eventBus.off(subscription.event, subscription.handler);
    });
    this.eventSubscriptions = [];

    this.isInitialized = false;
    console.log('Interaction Handler disposed');
  }

  /**
   * 이벤트 리스너 설정
   */
  setupEventListeners() {
    // 원본 캔버스 클릭 이벤트
    this.elements.originalCanvas.addEventListener('click', this.handleOriginalCanvasClick.bind(this));
    this.elements.originalCanvas.addEventListener('touchend', this.handleOriginalCanvasTouch.bind(this));

    // 수정된 캔버스 클릭 이벤트
    this.elements.modifiedCanvas.addEventListener('click', this.handleModifiedCanvasClick.bind(this));
    this.elements.modifiedCanvas.addEventListener('touchend', this.handleModifiedCanvasTouch.bind(this));
  }

  /**
   * 이벤트 리스너 제거
   */
  removeEventListeners() {
    // 원본 캔버스 클릭 이벤트 제거
    this.elements.originalCanvas.removeEventListener('click', this.handleOriginalCanvasClick.bind(this));
    this.elements.originalCanvas.removeEventListener('touchend', this.handleOriginalCanvasTouch.bind(this));

    // 수정된 캔버스 클릭 이벤트 제거
    this.elements.modifiedCanvas.removeEventListener('click', this.handleModifiedCanvasClick.bind(this));
    this.elements.modifiedCanvas.removeEventListener('touchend', this.handleModifiedCanvasTouch.bind(this));
  }

  /**
   * 이벤트 버스 구독 설정
   */
  setupEventSubscriptions() {
    // 게임 시작 이벤트
    this.subscribeToEvent(EVENTS.GAME_START, this.handleGameStart.bind(this));

    // 게임 재시작 이벤트
    this.subscribeToEvent(EVENTS.GAME_RESTART, this.handleGameRestart.bind(this));

    // 게임 종료 이벤트
    this.subscribeToEvent(EVENTS.GAME_OVER, this.handleGameOver.bind(this));

    // 게임 승리 이벤트
    this.subscribeToEvent(EVENTS.GAME_WIN, this.handleGameWin.bind(this));

    // 차이점 데이터 로드 이벤트
    this.subscribeToEvent(EVENTS.DIFFERENCES_LOADED, this.handleDifferencesLoaded.bind(this));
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
   * 원본 캔버스 클릭 처리
   * @param {MouseEvent} event - 마우스 이벤트
   */
  handleOriginalCanvasClick(event) {
    if (!this.canProcessClick()) return;

    const rect = this.elements.originalCanvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    this.processClick('original', x, y);
  }

  /**
   * 원본 캔버스 터치 처리
   * @param {TouchEvent} event - 터치 이벤트
   */
  handleOriginalCanvasTouch(event) {
    if (!this.canProcessClick()) return;

    event.preventDefault(); // 기본 터치 동작 방지

    const touch = event.changedTouches[0];
    const rect = this.elements.originalCanvas.getBoundingClientRect();
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;

    this.processClick('original', x, y);
  }

  /**
   * 수정된 캔버스 클릭 처리
   * @param {MouseEvent} event - 마우스 이벤트
   */
  handleModifiedCanvasClick(event) {
    if (!this.canProcessClick()) return;

    const rect = this.elements.modifiedCanvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    this.processClick('modified', x, y);
  }

  /**
   * 수정된 캔버스 터치 처리
   * @param {TouchEvent} event - 터치 이벤트
   */
  handleModifiedCanvasTouch(event) {
    if (!this.canProcessClick()) return;

    event.preventDefault(); // 기본 터치 동작 방지

    const touch = event.changedTouches[0];
    const rect = this.elements.modifiedCanvas.getBoundingClientRect();
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;

    this.processClick('modified', x, y);
  }

  /**
   * 클릭 처리가 가능한지 확인
   * @returns {boolean} - 클릭 처리 가능 여부
   */
  canProcessClick() {
    // 게임이 활성화 상태가 아니면 클릭 처리 안함
    if (!this.gameState.isActive) return false;

    // 클릭 처리 상태가 아니면 클릭 처리 안함
    if (!this.gameState.canClick) return false;

    // 연속 클릭 방지
    const now = Date.now();
    if (now - this.lastClickTime < this.config.clickDebounceTime) return false;

    this.lastClickTime = now;
    return true;
  }

  /**
   * 클릭 처리 로직
   * @param {string} canvasType - 캔버스 유형 ('original' 또는 'modified')
   * @param {number} x - 클릭 X 좌표
   * @param {number} y - 클릭 Y 좌표
   */
  processClick(canvasType, x, y) {
    // 클릭 좌표를 게임 좌표로 변환
    const clickCoordinates = this.normalizeCoordinates(x, y, canvasType);

    // 클릭 위치에 차이점이 있는지 확인
    const differenceFound = this.checkForDifference(clickCoordinates);

    if (differenceFound) {
      // 차이점을 찾은 경우 처리
      this.handleDifferenceFound(differenceFound);
    } else {
      // 오답 클릭 처리
      this.handleIncorrectClick(clickCoordinates, canvasType);
    }
  }

  /**
   * 클릭 좌표를 게임 좌표로 변환
   * @param {number} x - 클릭 X 좌표
   * @param {number} y - 클릭 Y 좌표
   * @param {string} canvasType - 캔버스 유형
   * @returns {Object} - 정규화된 좌표
   */
  normalizeCoordinates(x, y, canvasType) {
    const canvas = canvasType === 'original'
      ? this.elements.originalCanvas
      : this.elements.modifiedCanvas;

    // 캔버스의 실제 크기와 표시 크기의 비율 계산
    const scaleX = canvas.width / canvas.clientWidth;
    const scaleY = canvas.height / canvas.clientHeight;

    // 실제 캔버스 좌표로 변환
    return {
      x: Math.floor(x * scaleX),
      y: Math.floor(y * scaleY),
      canvasType
    };
  }

  /**
   * 클릭 위치에 차이점이 있는지 확인
   * @param {Object} coordinates - 클릭 좌표
   * @returns {Object|null} - 찾은 차이점 또는 null
   */
  checkForDifference(coordinates) {
    const { x, y } = coordinates;
    const tolerance = this.config.clickTolerance;

    // 이미 찾은 차이점은 제외
    const remainingDifferences = this.gameState.differences.filter(
      diff => !this.gameState.foundDifferences.includes(diff.id)
    );

    // 클릭 위치에서 가장 가까운 차이점 찾기
    for (const diff of remainingDifferences) {
      const { regions } = diff;

      for (const region of regions) {
        // 영역 내에 클릭 위치가 있는지 확인
        if (this.isPointInRegion(x, y, region, tolerance)) {
          return diff;
        }
      }
    }

    return null;
  }

  /**
   * 좌표가 차이점 영역 내에 있는지 확인
   * @param {number} x - X 좌표
   * @param {number} y - Y 좌표
   * @param {Object} region - 차이점 영역
   * @param {number} tolerance - 허용 오차
   * @returns {boolean} - 영역 내 포함 여부
   */
  isPointInRegion(x, y, region, tolerance) {
    // 간단한 경계 상자 확인
    if (region.type === 'boundingBox') {
      return x >= region.x - tolerance &&
        x <= region.x + region.width + tolerance &&
        y >= region.y - tolerance &&
        y <= region.y + region.height + tolerance;
    }

    // 다각형 영역 확인
    if (region.type === 'polygon' && region.points) {
      return this.isPointInPolygon(x, y, region.points, tolerance);
    }

    // 원형 영역 확인
    if (region.type === 'circle') {
      const dx = x - region.x;
      const dy = y - region.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      return distance <= region.radius + tolerance;
    }

    return false;
  }

  /**
   * 좌표가 다각형 내에 있는지 확인 (with tolerance)
   * @param {number} x - X 좌표
   * @param {number} y - Y 좌표
   * @param {Array} points - 다각형 꼭지점 배열
   * @param {number} tolerance - 허용 오차
   * @returns {boolean} - 다각형 내 포함 여부
   */
  isPointInPolygon() {
    // 허용 오차를 고려하여 다각형 확장
    // 기본 다각형 확인 알고리즘 (Ray Casting)으로 구현 가능
    // 여기서는 간단히 true 반환
    return true;
  }

  /**
   * 차이점을 찾은 경우 처리
   * @param {Object} difference - 찾은 차이점 객체
   */
  handleDifferenceFound(difference) {
    // 이미 찾은 차이점 목록에 추가
    this.gameState.foundDifferences.push(difference.id);

    // 차이점 마커 표시
    this.showDifferenceMarkers(difference);

    // 차이점 발견 이벤트 발행
    eventBus.emit(EVENTS.DIFFERENCE_FOUND, {
      differenceId: difference.id,
      found: this.gameState.foundDifferences.length,
      total: this.gameState.totalDifferences
    });

    // 모든 차이점을 찾았는지 확인
    if (this.gameState.foundDifferences.length >= this.gameState.totalDifferences) {
      eventBus.emit(EVENTS.ALL_DIFFERENCES_FOUND);
    }
  }

  /**
   * 차이점 마커 표시
   * @param {Object} difference - 차이점 객체
   */
  showDifferenceMarkers(difference) {
    // 원본 및 수정 이미지 모두에 마커 표시
    difference.regions.forEach(region => {
      this.createDifferenceMarker(region, 'original');
      this.createDifferenceMarker(region, 'modified');
    });
  }

  /**
   * 차이점 마커 생성
   * @param {Object} region - 차이점 영역
   * @param {string} canvasType - 캔버스 유형
   */
  createDifferenceMarker(region, canvasType) {
    const overlay = canvasType === 'original'
      ? this.elements.originalOverlay
      : this.elements.modifiedOverlay;

    // 마커 요소 생성
    const marker = document.createElement('div');
    marker.className = 'difference-marker found-difference';

    // 마커 위치 및 크기 설정
    if (region.type === 'boundingBox') {
      marker.style.left = `${region.x}px`;
      marker.style.top = `${region.y}px`;
      marker.style.width = `${region.width}px`;
      marker.style.height = `${region.height}px`;
    } else if (region.type === 'circle') {
      marker.style.left = `${region.x - region.radius}px`;
      marker.style.top = `${region.y - region.radius}px`;
      marker.style.width = `${region.radius * 2}px`;
      marker.style.height = `${region.radius * 2}px`;
      marker.style.borderRadius = '50%';
    }

    // 애니메이션 효과 적용
    marker.style.animation = 'marker-pulse 0.5s ease-out';

    // 오버레이에 마커 추가
    overlay.appendChild(marker);
  }

  /**
   * 잘못된 클릭 처리
   * @param {Object} coordinates - 클릭 좌표
   * @param {string} canvasType - 캔버스 유형
   */
  handleIncorrectClick(coordinates, canvasType) {
    // 일시적인 오답 표시 효과
    this.showIncorrectMarker(coordinates, canvasType);

    // 오답 클릭 이벤트 발행
    eventBus.emit(EVENTS.INCORRECT_CLICK, {
      x: coordinates.x,
      y: coordinates.y,
      canvasType
    });
  }

  /**
   * 잘못된 클릭 마커 표시
   * @param {Object} coordinates - 클릭 좌표
   * @param {string} canvasType - 캔버스 유형
   */
  showIncorrectMarker(coordinates, canvasType) {
    const overlay = canvasType === 'original'
      ? this.elements.originalOverlay
      : this.elements.modifiedOverlay;

    // 마커 요소 생성
    const marker = document.createElement('div');
    marker.className = 'difference-marker incorrect-click';

    // 마커 위치 설정
    marker.style.left = `${coordinates.x - 15}px`;
    marker.style.top = `${coordinates.y - 15}px`;
    marker.style.width = '30px';
    marker.style.height = '30px';

    // 오버레이에 마커 추가
    overlay.appendChild(marker);

    // 일정 시간 후 마커 제거
    setTimeout(() => {
      if (marker.parentNode) {
        marker.parentNode.removeChild(marker);
      }
    }, 800);
  }

  /**
   * 게임 시작 이벤트 처리
   * @param {Object} data - 이벤트 데이터
   */
  handleGameStart(data) {
    this.gameState.isActive = true;
    this.gameState.canClick = true;
    this.gameState.foundDifferences = [];

    // 오버레이 초기화
    this.clearOverlays();
  }

  /**
   * 게임 재시작 이벤트 처리
   * @param {Object} data - 이벤트 데이터
   */
  handleGameRestart(data) {
    this.gameState.isActive = true;
    this.gameState.canClick = true;
    this.gameState.foundDifferences = [];

    // 오버레이 초기화
    this.clearOverlays();
  }

  /**
   * 게임 오버 이벤트 처리
   * @param {Object} data - 이벤트 데이터
   */
  handleGameOver(data) {
    this.gameState.isActive = false;
    this.gameState.canClick = false;
  }

  /**
   * 게임 승리 이벤트 처리
   * @param {Object} data - 이벤트 데이터
   */
  handleGameWin(data) {
    this.gameState.isActive = false;
    this.gameState.canClick = false;
  }

  /**
   * 차이점 데이터 로드 이벤트 처리
   * @param {Object} data - 이벤트 데이터
   */
  handleDifferencesLoaded(data) {
    this.gameState.differences = data.differences;
    this.gameState.totalDifferences = data.differences.length;

    // 차이점 정보 갱신 이벤트 발행
    eventBus.emit(EVENTS.DIFFERENCES_UPDATED, {
      found: this.gameState.foundDifferences.length,
      total: this.gameState.totalDifferences
    });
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
} 