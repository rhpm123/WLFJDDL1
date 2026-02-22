/**
 * canvas-effects.js
 * 
 * 캔버스 시각 효과를 관리합니다.
 * 차이점 하이라이트, 애니메이션, 마커 효과 등을 제공합니다.
 */

import { ModuleInterface } from '../../core/module-interface.js';
import { logger } from '../../utils/common.js';
import { CANVAS_EVENTS } from './canvas-renderer.js';

// 효과 상수 정의
export const EFFECTS = {
  HIGHLIGHT: 'highlight',
  PULSE: 'pulse',
  MAGNIFY: 'magnify',
  BLINK: 'blink',
  WAVE: 'wave',
  FLICKER: 'flicker',
  SPOTLIGHT: 'spotlight',
  OUTLINE: 'outline'
};

// 효과 타입 상수
export const EFFECT_TYPE = {
  CLICK: 'click',
  DIFFERENCE: 'difference',
  MARKER: 'marker',
  HINT: 'hint'
};

/**
 * 캔버스 효과 관리자 클래스
 * 다양한 시각적 효과를 제공합니다.
 */
export class CanvasEffects extends ModuleInterface {
  /**
   * 캔버스 효과 관리자 생성자
   */
  constructor() {
    super('CanvasEffects');
    this.eventBus = null;
    this.canvasRenderer = null;

    // 활성 효과 목록
    this.activeEffects = new Map();

    // 효과 설정
    this.clickEffectDuration = 1000; // 밀리초
    this.differencesHighlight = new Map();
    this.markersHighlight = new Map();

    // 효과 애니메이션 관리
    this.animationFrameId = null;
    this.lastFrameTime = 0;

    // 효과 오버레이 캔버스
    this.leftOverlay = null;
    this.rightOverlay = null;
    this.leftOverlayContext = null;
    this.rightOverlayContext = null;
  }

  /**
   * 모듈 초기화
   * @param {Object} dependencies - 의존성 객체
   */
  async initialize(dependencies) {
    try {
      if (!dependencies || !dependencies.eventBus || !dependencies.canvasRenderer) {
        throw new Error('CanvasEffects 초기화에 필요한 의존성이 제공되지 않았습니다.');
      }

      this.eventBus = dependencies.eventBus;
      this.canvasRenderer = dependencies.canvasRenderer;

      // 이벤트 구독
      this.eventBus.on(CANVAS_EVENTS.CANVAS_CLICK, this._handleCanvasClick.bind(this));
      this.eventBus.on(CANVAS_EVENTS.CANVAS_RESIZE, this._handleCanvasResize.bind(this));

      logger.info('CanvasEffects 모듈이 초기화되었습니다.');
      return true;
    } catch (error) {
      logger.error('CanvasEffects 초기화 중 오류 발생:', error);
      return false;
    }
  }

  /**
   * 모듈 실행
   */
  async execute() {
    try {
      // 효과 오버레이 캔버스 생성
      this._createEffectOverlays();

      // 애니메이션 루프 시작
      this._startAnimationLoop();

      logger.info('CanvasEffects 모듈이 실행되었습니다.');
      return true;
    } catch (error) {
      logger.error('CanvasEffects 실행 중 오류 발생:', error);
      return false;
    }
  }

  /**
   * 모듈 제거
   */
  async dispose() {
    try {
      // 애니메이션 루프 중지
      this._stopAnimationLoop();

      // 오버레이 제거
      this._removeEffectOverlays();

      // 활성 효과 제거
      this.activeEffects.clear();
      this.differencesHighlight.clear();
      this.markersHighlight.clear();

      logger.info('CanvasEffects 모듈이 제거되었습니다.');
      return true;
    } catch (error) {
      logger.error('CanvasEffects 제거 중 오류 발생:', error);
      return false;
    }
  }

  /**
   * 효과 오버레이 캔버스 생성
   * @private
   */
  _createEffectOverlays() {
    const { leftCanvas, rightCanvas } = this.canvasRenderer.getCanvasElements();
    if (!leftCanvas || !rightCanvas) {
      logger.warn('캔버스 엘리먼트가 설정되지 않았습니다.');
      return;
    }

    // 왼쪽 오버레이 캔버스 생성
    this.leftOverlay = document.createElement('canvas');
    this.leftOverlay.className = 'canvas-effect-overlay left';
    leftCanvas.parentNode.appendChild(this.leftOverlay);
    this.leftOverlayContext = this.leftOverlay.getContext('2d');

    // 오른쪽 오버레이 캔버스 생성
    this.rightOverlay = document.createElement('canvas');
    this.rightOverlay.className = 'canvas-effect-overlay right';
    rightCanvas.parentNode.appendChild(this.rightOverlay);
    this.rightOverlayContext = this.rightOverlay.getContext('2d');

    // 오버레이 캔버스 스타일 설정
    [this.leftOverlay, this.rightOverlay].forEach(overlay => {
      overlay.style.position = 'absolute';
      overlay.style.top = '0';
      overlay.style.left = '0';
      overlay.style.pointerEvents = 'none'; // 클릭 이벤트가 하단 캔버스로 전달되도록
      overlay.style.zIndex = '10';
    });

    // 오버레이 크기 초기화
    this._updateOverlaySize();
  }

  /**
   * 효과 오버레이 제거
   * @private
   */
  _removeEffectOverlays() {
    if (this.leftOverlay && this.leftOverlay.parentNode) {
      this.leftOverlay.parentNode.removeChild(this.leftOverlay);
    }

    if (this.rightOverlay && this.rightOverlay.parentNode) {
      this.rightOverlay.parentNode.removeChild(this.rightOverlay);
    }

    this.leftOverlay = null;
    this.rightOverlay = null;
    this.leftOverlayContext = null;
    this.rightOverlayContext = null;
  }

  /**
   * 오버레이 크기 업데이트
   * @private
   */
  _updateOverlaySize() {
    const { leftCanvas, rightCanvas } = this.canvasRenderer.getCanvasElements();
    if (!leftCanvas || !rightCanvas || !this.leftOverlay || !this.rightOverlay) return;

    // 캔버스 크기 가져오기
    const leftRect = leftCanvas.getBoundingClientRect();
    const rightRect = rightCanvas.getBoundingClientRect();

    // CSS 크기 설정
    this.leftOverlay.style.width = `${leftRect.width}px`;
    this.leftOverlay.style.height = `${leftRect.height}px`;
    this.rightOverlay.style.width = `${rightRect.width}px`;
    this.rightOverlay.style.height = `${rightRect.height}px`;

    // 픽셀 비율 적용
    const pixelRatio = window.devicePixelRatio || 1;
    this.leftOverlay.width = Math.floor(leftRect.width * pixelRatio);
    this.leftOverlay.height = Math.floor(leftRect.height * pixelRatio);
    this.rightOverlay.width = Math.floor(rightRect.width * pixelRatio);
    this.rightOverlay.height = Math.floor(rightRect.height * pixelRatio);

    // 컨텍스트 스케일 설정
    this.leftOverlayContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    this.rightOverlayContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }

  /**
   * 캔버스 클릭 이벤트 핸들러
   * @param {Object} data - 클릭 이벤트 데이터
   * @private
   */
  _handleCanvasClick(data) {
    // 클릭 효과 추가
    this.addClickEffect(data.canvasX, data.canvasY, data.isLeftCanvas ? 'left' : 'right');
  }

  /**
   * 캔버스 리사이즈 이벤트 핸들러
   * @private
   */
  _handleCanvasResize() {
    this._updateOverlaySize();
  }

  /**
   * 애니메이션 루프 시작
   * @private
   */
  _startAnimationLoop() {
    if (this.animationFrameId) {
      this._stopAnimationLoop();
    }

    this.lastFrameTime = performance.now();
    this._animationLoop(this.lastFrameTime);
  }

  /**
   * 애니메이션 루프 중지
   * @private
   */
  _stopAnimationLoop() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  /**
   * 효과 애니메이션 루프
   * @param {number} timestamp - 현재 타임스탬프
   * @private
   */
  _animationLoop(timestamp) {
    const deltaTime = timestamp - this.lastFrameTime;
    this.lastFrameTime = timestamp;

    // 효과 업데이트
    this._updateEffects(deltaTime);

    // 효과 렌더링
    this._renderEffects();

    // 다음 프레임 예약
    this.animationFrameId = requestAnimationFrame(this._animationLoop.bind(this));
  }

  /**
   * 효과 업데이트
   * @param {number} deltaTime - 경과 시간(ms)
   * @private
   */
  _updateEffects(deltaTime) {
    // 만료된 효과 확인
    const expiredEffects = [];

    for (const [id, effect] of this.activeEffects.entries()) {
      // 남은 시간 업데이트
      if (effect.duration) {
        effect.remainingTime -= deltaTime;

        // 효과 만료 체크
        if (effect.remainingTime <= 0) {
          expiredEffects.push(id);
          continue;
        }
      }

      // 효과 애니메이션 프로그래스 업데이트
      if (effect.duration) {
        effect.progress = 1 - (effect.remainingTime / effect.duration);
      }
    }

    // 만료된 효과 제거
    expiredEffects.forEach(id => this.activeEffects.delete(id));
  }

  /**
   * 효과 렌더링
   * @private
   */
  _renderEffects() {
    // 오버레이 클리어
    this._clearOverlays();

    // 차이점 하이라이트 렌더링
    this._renderDifferenceHighlights();

    // 마커 하이라이트 렌더링
    this._renderMarkerHighlights();

    // 활성 효과 렌더링
    this._renderActiveEffects();
  }

  /**
   * 오버레이 캔버스 클리어
   * @private
   */
  _clearOverlays() {
    if (this.leftOverlayContext) {
      this.leftOverlayContext.clearRect(0, 0, this.leftOverlay.width, this.leftOverlay.height);
    }

    if (this.rightOverlayContext) {
      this.rightOverlayContext.clearRect(0, 0, this.rightOverlay.width, this.rightOverlay.height);
    }
  }

  /**
   * 차이점 하이라이트 렌더링
   * @private
   */
  _renderDifferenceHighlights() {
    if (this.differencesHighlight.size === 0) return;

    const { zoomLevel, panOffset } = this.canvasRenderer.getViewState();

    // 차이점 그룹 렌더링
    for (const [id, highlight] of this.differencesHighlight.entries()) {
      // 차이점이 화면에 보이는지 확인 (성능 최적화)
      if (!this._isRectVisible(highlight.rect, zoomLevel, panOffset)) continue;

      // 양쪽 캔버스 모두에 동일하게 렌더링
      [
        { context: this.leftOverlayContext, isLeft: true },
        { context: this.rightOverlayContext, isLeft: false }
      ].forEach(({ context, isLeft }) => {
        if (!context) return;

        context.save();

        // 변환 적용 (줌 및 패닝)
        context.translate(panOffset.x, panOffset.y);
        context.scale(zoomLevel, zoomLevel);

        // 스타일 선택
        const style = this._getHighlightStyle(highlight, isLeft);

        // 경계 영역 렌더링
        this._renderHighlightShape(context, highlight, style);

        context.restore();
      });
    }
  }

  /**
   * 마커 하이라이트 렌더링
   * @private
   */
  _renderMarkerHighlights() {
    if (this.markersHighlight.size === 0) return;

    const { zoomLevel, panOffset } = this.canvasRenderer.getViewState();

    // 마커 그룹 렌더링
    for (const [id, marker] of this.markersHighlight.entries()) {
      // 마커가 화면에 보이는지 확인
      if (!this._isRectVisible(marker.rect, zoomLevel, panOffset)) continue;

      // 좌측/우측 표시 결정
      const leftContext = marker.showOnLeft ? this.leftOverlayContext : null;
      const rightContext = marker.showOnRight ? this.rightOverlayContext : null;

      // 마커 렌더링
      [
        { context: leftContext, isLeft: true },
        { context: rightContext, isLeft: false }
      ].forEach(({ context, isLeft }) => {
        if (!context) return;

        context.save();

        // 변환 적용 (줌 및 패닝)
        context.translate(panOffset.x, panOffset.y);
        context.scale(zoomLevel, zoomLevel);

        // 마커 스타일
        const style = this._getMarkerStyle(marker, isLeft);

        // 마커 렌더링
        this._renderMarkerShape(context, marker, style);

        context.restore();
      });
    }
  }

  /**
   * 활성 효과 렌더링
   * @private
   */
  _renderActiveEffects() {
    const { zoomLevel, panOffset } = this.canvasRenderer.getViewState();

    // 활성 효과 렌더링
    for (const effect of this.activeEffects.values()) {
      // 캔버스 선택
      const context = effect.side === 'left' ? this.leftOverlayContext :
        effect.side === 'right' ? this.rightOverlayContext : null;

      if (!context) continue;

      context.save();

      // 변환 적용 (줌 및 패닝)
      context.translate(panOffset.x, panOffset.y);
      context.scale(zoomLevel, zoomLevel);

      // 효과 타입에 따른 렌더링
      switch (effect.type) {
        case EFFECT_TYPE.CLICK:
          this._renderClickEffect(context, effect);
          break;
        case EFFECT_TYPE.HINT:
          this._renderHintEffect(context, effect);
          break;
        // 추가 효과 타입
      }

      context.restore();
    }
  }

  /**
   * 클릭 효과 렌더링
   * @param {CanvasRenderingContext2D} context - 렌더링 컨텍스트
   * @param {Object} effect - 효과 객체
   * @private
   */
  _renderClickEffect(context, effect) {
    const { x, y, progress, effectName } = effect;

    // 효과 이름에 따른 렌더링
    switch (effectName || EFFECTS.PULSE) {
      case EFFECTS.PULSE: {
        // 펄스 애니메이션
        const maxRadius = 40;
        const radius = maxRadius * progress;
        const alpha = 1 - progress;

        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fillStyle = `rgba(255, 255, 255, ${alpha * 0.5})`;
        context.fill();

        context.beginPath();
        context.arc(x, y, radius * 0.7, 0, Math.PI * 2);
        context.fillStyle = `rgba(255, 255, 255, ${alpha * 0.7})`;
        context.fill();
        break;
      }

      case EFFECTS.HIGHLIGHT: {
        // 하이라이트 효과
        const size = 30;
        const half = size / 2;

        context.fillStyle = `rgba(255, 255, 0, ${0.7 * (1 - progress)})`;
        context.fillRect(x - half, y - half, size, size);
        break;
      }

      // 추가 효과 구현
    }
  }

  /**
   * 힌트 효과 렌더링
   * @param {CanvasRenderingContext2D} context - 렌더링 컨텍스트
   * @param {Object} effect - 효과 객체
   * @private
   */
  _renderHintEffect(context, effect) {
    const { x, y, progress, effectName, radius } = effect;

    // 효과 이름에 따른 렌더링
    switch (effectName || EFFECTS.BLINK) {
      case EFFECTS.BLINK: {
        // 깜빡임 효과
        const blink = Math.sin(progress * Math.PI * 10) > 0;
        if (!blink) return;

        const hintRadius = radius || 30;

        context.beginPath();
        context.arc(x, y, hintRadius, 0, Math.PI * 2);
        context.fillStyle = 'rgba(255, 255, 0, 0.3)';
        context.fill();

        context.beginPath();
        context.arc(x, y, hintRadius, 0, Math.PI * 2);
        context.strokeStyle = 'rgba(255, 200, 0, 0.8)';
        context.lineWidth = 2;
        context.stroke();
        break;
      }

      case EFFECTS.SPOTLIGHT: {
        // 스포트라이트 효과
        const spotRadius = radius || 40;
        const gradient = context.createRadialGradient(x, y, 0, x, y, spotRadius);

        gradient.addColorStop(0, 'rgba(255, 255, 0, 0.7)');
        gradient.addColorStop(0.7, 'rgba(255, 255, 0, 0.1)');
        gradient.addColorStop(1, 'rgba(255, 255, 0, 0)');

        context.beginPath();
        context.arc(x, y, spotRadius, 0, Math.PI * 2);
        context.fillStyle = gradient;
        context.fill();
        break;
      }

      // 추가 효과 구현
    }
  }

  /**
   * 하이라이트 모양 렌더링
   * @param {CanvasRenderingContext2D} context - 렌더링 컨텍스트
   * @param {Object} highlight - 하이라이트 객체
   * @param {Object} style - 스타일 객체
   * @private
   */
  _renderHighlightShape(context, highlight, style) {
    const { rect, shape } = highlight;

    if (shape === 'circle') {
      // 원형 하이라이트
      const radius = Math.max(rect.width, rect.height) / 2;
      const centerX = rect.x + rect.width / 2;
      const centerY = rect.y + rect.height / 2;

      context.beginPath();
      context.arc(centerX, centerY, radius, 0, Math.PI * 2);
      context.fillStyle = style.fill;
      context.fill();

      if (style.stroke) {
        context.strokeStyle = style.stroke;
        context.lineWidth = style.lineWidth || 2;
        context.stroke();
      }
    } else {
      // 기본 직사각형 하이라이트
      context.fillStyle = style.fill;
      context.fillRect(rect.x, rect.y, rect.width, rect.height);

      if (style.stroke) {
        context.strokeStyle = style.stroke;
        context.lineWidth = style.lineWidth || 2;
        context.strokeRect(rect.x, rect.y, rect.width, rect.height);
      }
    }
  }

  /**
   * 마커 모양 렌더링
   * @param {CanvasRenderingContext2D} context - 렌더링 컨텍스트
   * @param {Object} marker - 마커 객체
   * @param {Object} style - 스타일 객체
   * @private
   */
  _renderMarkerShape(context, marker, style) {
    const { x, y, size, shape } = marker;
    const halfSize = size / 2;

    switch (shape) {
      case 'circle': {
        context.beginPath();
        context.arc(x, y, halfSize, 0, Math.PI * 2);
        context.fillStyle = style.fill;
        context.fill();

        if (style.stroke) {
          context.strokeStyle = style.stroke;
          context.lineWidth = style.lineWidth || 2;
          context.stroke();
        }
        break;
      }

      case 'cross': {
        const crossSize = size * 0.7;
        context.beginPath();
        context.moveTo(x - crossSize, y - crossSize);
        context.lineTo(x + crossSize, y + crossSize);
        context.moveTo(x + crossSize, y - crossSize);
        context.lineTo(x - crossSize, y + crossSize);

        context.strokeStyle = style.stroke || style.fill;
        context.lineWidth = style.lineWidth || 3;
        context.stroke();
        break;
      }

      case 'square':
      default:
        context.fillStyle = style.fill;
        context.fillRect(x - halfSize, y - halfSize, size, size);

        if (style.stroke) {
          context.strokeStyle = style.stroke;
          context.lineWidth = style.lineWidth || 2;
          context.strokeRect(x - halfSize, y - halfSize, size, size);
        }
    }
  }

  /**
   * 하이라이트 스타일 가져오기
   * @param {Object} highlight - 하이라이트 객체
   * @param {boolean} isLeft - 왼쪽 캔버스인지 여부
   * @returns {Object} 스타일 객체
   * @private
   */
  _getHighlightStyle(highlight, isLeft) {
    // 기본 스타일
    const defaultStyle = {
      fill: 'rgba(255, 255, 0, 0.3)',
      stroke: 'rgba(255, 200, 0, 0.8)',
      lineWidth: 2
    };

    // 강조 상태에 따른 스타일
    if (highlight.status === 'found') {
      // 발견된 차이점은 초록색으로 표시
      return {
        fill: 'rgba(0, 255, 0, 0.3)',
        stroke: 'rgba(0, 200, 0, 0.8)',
        lineWidth: 2
      };
    } else if (highlight.status === 'hint') {
      // 힌트는 파란색으로 표시
      return {
        fill: 'rgba(0, 100, 255, 0.3)',
        stroke: 'rgba(0, 100, 255, 0.8)',
        lineWidth: 2
      };
    }

    // 하이라이트 객체에 스타일이 있으면 사용
    return highlight.style || defaultStyle;
  }

  /**
   * 마커 스타일 가져오기
   * @param {Object} marker - 마커 객체
   * @param {boolean} isLeft - 왼쪽 캔버스인지 여부
   * @returns {Object} 스타일 객체
   * @private
   */
  _getMarkerStyle(marker, isLeft) {
    // 기본 스타일
    const defaultStyle = {
      fill: 'rgba(255, 0, 0, 0.5)',
      stroke: 'rgba(255, 0, 0, 0.8)',
      lineWidth: 2
    };

    // 마커 타입에 따른 스타일
    if (marker.type === 'hint') {
      return {
        fill: 'rgba(0, 100, 255, 0.5)',
        stroke: 'rgba(0, 100, 255, 0.8)',
        lineWidth: 2
      };
    } else if (marker.type === 'found') {
      return {
        fill: 'rgba(0, 255, 0, 0.5)',
        stroke: 'rgba(0, 200, 0, 0.8)',
        lineWidth: 2
      };
    }

    // 마커 객체에 스타일이 있으면 사용
    return marker.style || defaultStyle;
  }

  /**
   * 영역이 화면에 보이는지 확인
   * @param {Object} rect - 확인할 영역
   * @param {number} zoomLevel - 줌 레벨
   * @param {Object} panOffset - 패닝 오프셋
   * @returns {boolean} 화면에 보이는지 여부
   * @private
   */
  _isRectVisible(rect, zoomLevel, panOffset) {
    if (!rect) return false;

    // 캔버스 크기 가져오기
    const canvasWidth = this.leftOverlay ? this.leftOverlay.width : 0;
    const canvasHeight = this.leftOverlay ? this.leftOverlay.height : 0;

    // 영역의 스크린 좌표 계산
    const screenX = rect.x * zoomLevel + panOffset.x;
    const screenY = rect.y * zoomLevel + panOffset.y;
    const screenWidth = rect.width * zoomLevel;
    const screenHeight = rect.height * zoomLevel;

    // 화면 밖에 있는지 확인
    return !(
      screenX + screenWidth < 0 ||
      screenY + screenHeight < 0 ||
      screenX > canvasWidth ||
      screenY > canvasHeight
    );
  }

  /**
   * 클릭 효과 추가
   * @param {number} x - X 좌표
   * @param {number} y - Y 좌표
   * @param {string} side - 캔버스 위치 ('left' 또는 'right')
   * @param {string} effectName - 효과 이름 (EFFECTS 상수)
   */
  addClickEffect(x, y, side, effectName = EFFECTS.PULSE) {
    const id = `click_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // 효과 설정
    const effect = {
      id,
      type: EFFECT_TYPE.CLICK,
      effectName,
      x,
      y,
      side,
      duration: this.clickEffectDuration,
      remainingTime: this.clickEffectDuration,
      progress: 0
    };

    // 활성 효과 목록에 추가
    this.activeEffects.set(id, effect);

    return id;
  }

  /**
   * 힌트 효과 추가
   * @param {number} x - X 좌표
   * @param {number} y - Y 좌표
   * @param {string} side - 캔버스 위치 ('left', 'right' 또는 'both')
   * @param {Object} options - 효과 옵션
   * @returns {string} 효과 ID
   */
  addHintEffect(x, y, side, options = {}) {
    const id = `hint_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // 효과 설정
    const effect = {
      id,
      type: EFFECT_TYPE.HINT,
      effectName: options.effectName || EFFECTS.BLINK,
      x,
      y,
      side,
      radius: options.radius || 30,
      duration: options.duration || 5000, // 기본 5초
      remainingTime: options.duration || 5000,
      progress: 0
    };

    // 활성 효과 목록에 추가
    this.activeEffects.set(id, effect);

    return id;
  }

  /**
   * 효과 제거
   * @param {string} id - 효과 ID
   * @returns {boolean} 제거 성공 여부
   */
  removeEffect(id) {
    return this.activeEffects.delete(id);
  }

  /**
   * 차이점 하이라이트 추가
   * @param {Object} rect - 차이점 영역 (x, y, width, height)
   * @param {Object} options - 하이라이트 옵션
   * @returns {string} 하이라이트 ID
   */
  addDifferenceHighlight(rect, options = {}) {
    const id = options.id || `diff_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // 하이라이트 설정
    const highlight = {
      id,
      rect,
      shape: options.shape || 'rect', // 'rect' or 'circle'
      status: options.status || 'default', // 'default', 'found', 'hint'
      style: options.style || null // 커스텀 스타일
    };

    // 하이라이트 목록에 추가
    this.differencesHighlight.set(id, highlight);

    return id;
  }

  /**
   * 차이점 하이라이트 상태 업데이트
   * @param {string} id - 하이라이트 ID
   * @param {string} status - 새 상태 ('default', 'found', 'hint')
   * @returns {boolean} 업데이트 성공 여부
   */
  updateDifferenceStatus(id, status) {
    if (!this.differencesHighlight.has(id)) return false;

    const highlight = this.differencesHighlight.get(id);
    highlight.status = status;

    return true;
  }

  /**
   * 차이점 하이라이트 제거
   * @param {string} id - 하이라이트 ID
   * @returns {boolean} 제거 성공 여부
   */
  removeDifferenceHighlight(id) {
    return this.differencesHighlight.delete(id);
  }

  /**
   * 모든 차이점 하이라이트 제거
   */
  clearDifferenceHighlights() {
    this.differencesHighlight.clear();
  }

  /**
   * 마커 추가
   * @param {number} x - X 좌표
   * @param {number} y - Y 좌표
   * @param {Object} options - 마커 옵션
   * @returns {string} 마커 ID
   */
  addMarker(x, y, options = {}) {
    const id = options.id || `marker_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const size = options.size || 20;

    // 마커 설정
    const marker = {
      id,
      x,
      y,
      rect: { // 충돌 감지용 사각형
        x: x - size / 2,
        y: y - size / 2,
        width: size,
        height: size
      },
      size,
      shape: options.shape || 'circle', // 'circle', 'square', 'cross'
      type: options.type || 'default', // 'default', 'hint', 'found'
      style: options.style || null, // 커스텀 스타일
      showOnLeft: options.showOnLeft !== false, // 기본값: true
      showOnRight: options.showOnRight !== false // 기본값: true
    };

    // 마커 목록에 추가
    this.markersHighlight.set(id, marker);

    return id;
  }

  /**
   * 마커 상태 업데이트
   * @param {string} id - 마커 ID
   * @param {string} type - 새 타입 ('default', 'hint', 'found')
   * @returns {boolean} 업데이트 성공 여부
   */
  updateMarkerType(id, type) {
    if (!this.markersHighlight.has(id)) return false;

    const marker = this.markersHighlight.get(id);
    marker.type = type;

    return true;
  }

  /**
   * 마커 제거
   * @param {string} id - 마커 ID
   * @returns {boolean} 제거 성공 여부
   */
  removeMarker(id) {
    return this.markersHighlight.delete(id);
  }

  /**
   * 모든 마커 제거
   */
  clearMarkers() {
    this.markersHighlight.clear();
  }

  /**
   * 모든 효과 제거
   */
  clearAllEffects() {
    this.activeEffects.clear();
    this.differencesHighlight.clear();
    this.markersHighlight.clear();
  }
}

export default CanvasEffects;