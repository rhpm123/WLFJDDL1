/**
 * canvas-renderer.js
 * 
 * Canvas 렌더링 시스템을 구현합니다.
 * 이미지 로딩 및 차이점 찾기 게임의 시각적 표현을 담당합니다.
 */

import { ModuleInterface } from '../../core/module-interface.js';
import { logger } from '../../utils/common.js';

// 이벤트 상수 정의
export const CANVAS_EVENTS = {
  RENDER_START: 'canvas:render:start',
  RENDER_COMPLETE: 'canvas:render:complete',
  RENDER_ERROR: 'canvas:render:error',
  ZOOM_CHANGE: 'canvas:zoom:change',
  PAN_CHANGE: 'canvas:pan:change',
  CANVAS_CLICK: 'canvas:click',
  CANVAS_RESIZE: 'canvas:resize'
};

/**
 * Canvas 렌더러 클래스
 * 이미지 페어 렌더링 및 인터랙션을 관리합니다.
 */
export class CanvasRenderer extends ModuleInterface {
  /**
   * Canvas 렌더러 생성자
   */
  constructor() {
    super('CanvasRenderer');
    this.eventBus = null;
    this.imageLoader = null;
    
    // 캔버스 엘리먼트
    this.leftCanvas = null;
    this.rightCanvas = null;
    
    // 캔버스 컨텍스트
    this.leftContext = null;
    this.rightContext = null;
    
    // 현재 로드된 이미지
    this.leftImage = null;
    this.rightImage = null;
    
    // 뷰 변환 상태
    this.zoomLevel = 1;
    this.panOffset = { x: 0, y: 0 };
    
    // 렌더링 설정
    this.renderQuality = 'high'; // 'low', 'medium', 'high'
    this.smoothing = true;
    this.synchronizedView = true; // 양쪽 캔버스 동기화 여부
    
    // 디버그 모드
    this.debugMode = false;
    
    // 애니메이션 상태
    this.animationFrameId = null;
    this.lastRenderTime = 0;
    this.fpsLimit = 60;
    
    // 클릭 핸들러 바인딩
    this._boundClickHandler = this._handleCanvasClick.bind(this);
  }

  /**
   * 모듈 초기화 (ModuleInterface 구현)
   * @param {Object} dependencies - 의존성 객체
   */
  async initialize(dependencies) {
    try {
      if (!dependencies || !dependencies.eventBus || !dependencies.imageLoader) {
        throw new Error('CanvasRenderer 초기화에 필요한 의존성이 제공되지 않았습니다.');
      }
      
      this.eventBus = dependencies.eventBus;
      this.imageLoader = dependencies.imageLoader;
      
      logger.info('CanvasRenderer 모듈이 초기화되었습니다.');
      return true;
    } catch (error) {
      logger.error('CanvasRenderer 초기화 중 오류 발생:', error);
      return false;
    }
  }

  /**
   * 모듈 실행 (ModuleInterface 구현)
   */
  async execute() {
    try {
      logger.info('CanvasRenderer 모듈이 실행되었습니다.');
      return true;
    } catch (error) {
      logger.error('CanvasRenderer 실행 중 오류 발생:', error);
      return false;
    }
  }

  /**
   * 모듈 제거 (ModuleInterface 구현)
   */
  async dispose() {
    try {
      this.stopRendering();
      this.removeEventListeners();
      this.clearCanvases();
      
      this.leftCanvas = null;
      this.rightCanvas = null;
      this.leftContext = null;
      this.rightContext = null;
      this.leftImage = null;
      this.rightImage = null;
      
      logger.info('CanvasRenderer 모듈이 제거되었습니다.');
      return true;
    } catch (error) {
      logger.error('CanvasRenderer 제거 중 오류 발생:', error);
      return false;
    }
  }

  /**
   * 캔버스 설정
   * @param {HTMLCanvasElement} leftCanvas - 왼쪽 캔버스 엘리먼트
   * @param {HTMLCanvasElement} rightCanvas - 오른쪽 캔버스 엘리먼트
   */
  setupCanvases(leftCanvas, rightCanvas) {
    if (!leftCanvas || !rightCanvas) {
      throw new Error('유효한 캔버스 엘리먼트가 제공되지 않았습니다.');
    }
    
    this.leftCanvas = leftCanvas;
    this.rightCanvas = rightCanvas;
    
    this.leftContext = leftCanvas.getContext('2d');
    this.rightContext = rightCanvas.getContext('2d');
    
    // 캔버스 크기 설정 및 HiDPI 지원
    this._updateCanvasSize(leftCanvas);
    this._updateCanvasSize(rightCanvas);
    
    // 이미지 스무딩 설정
    this._setImageSmoothing(this.smoothing);
    
    // 이벤트 리스너 추가
    this._setupEventListeners();
    
    logger.info('캔버스가 설정되었습니다.');
  }

  /**
   * 이미지 로드 및 렌더링
   * @param {string} leftImageSrc - 왼쪽 이미지 URL
   * @param {string} rightImageSrc - 오른쪽 이미지 URL
   * @returns {Promise<boolean>} 렌더링 성공 여부
   */
  async loadAndRenderImages(leftImageSrc, rightImageSrc) {
    if (!this.leftCanvas || !this.rightCanvas) {
      throw new Error('캔버스가 설정되지 않았습니다. setupCanvases()를 먼저 호출하세요.');
    }
    
    try {
      logger.info('이미지 로드 및 렌더링 시작...');
      this.eventBus.emit(CANVAS_EVENTS.RENDER_START, { leftSrc: leftImageSrc, rightSrc: rightImageSrc });
      
      // 이미지 병렬 로드
      const [leftImage, rightImage] = await Promise.all([
        this.imageLoader.loadImage(leftImageSrc),
        this.imageLoader.loadImage(rightImageSrc)
      ]);
      
      // 로드된 이미지 저장
      this.leftImage = leftImage;
      this.rightImage = rightImage;
      
      // 기본 변환 재설정
      this.resetView();
      
      // 이미지 렌더링
      this._renderImages();
      
      // 애니메이션 시작
      this.startRendering();
      
      this.eventBus.emit(CANVAS_EVENTS.RENDER_COMPLETE, {
        leftImage,
        rightImage,
        dimensions: {
          width: leftImage.width,
          height: leftImage.height
        }
      });
      
      return true;
    } catch (error) {
      logger.error('이미지 로드 및 렌더링 중 오류 발생:', error);
      this.eventBus.emit(CANVAS_EVENTS.RENDER_ERROR, { error });
      return false;
    }
  }

  /**
   * 렌더링 루프 시작
   */
  startRendering() {
    if (this.animationFrameId) {
      this.stopRendering();
    }
    
    this.lastRenderTime = 0;
    this._renderLoop(0);
  }

  /**
   * 렌더링 루프 중지
   */
  stopRendering() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  /**
   * 뷰 변환 초기화 (줌 및 패닝 리셋)
   */
  resetView() {
    this.zoomLevel = 1;
    this.panOffset = { x: 0, y: 0 };
    
    this.eventBus.emit(CANVAS_EVENTS.ZOOM_CHANGE, { zoomLevel: this.zoomLevel });
    this.eventBus.emit(CANVAS_EVENTS.PAN_CHANGE, { panOffset: this.panOffset });
    
    this._renderImages();
  }

  /**
   * 줌 레벨 설정
   * @param {number} level - 새 줌 레벨 (1 = 100%)
   * @param {Object} point - 줌 중심점 (캔버스 좌표계)
   */
  setZoom(level, point = { x: null, y: null }) {
    // 줌 레벨 범위 제한
    const newZoom = Math.max(0.1, Math.min(5, level));
    
    if (newZoom === this.zoomLevel) return;
    
    // 줌 중심점 - 제공되지 않으면 캔버스 중심 사용
    const center = {
      x: point.x ?? this.leftCanvas.width / 2,
      y: point.y ?? this.leftCanvas.height / 2
    };
    
    // 기존 위치에서 중심점까지의 벡터
    const dx = (center.x - this.panOffset.x) / this.zoomLevel;
    const dy = (center.y - this.panOffset.y) / this.zoomLevel;
    
    // 새 줌 레벨로 조정된 중심점까지의 벡터
    const newX = center.x - dx * newZoom;
    const newY = center.y - dy * newZoom;
    
    // 새 줌 및 패닝 적용
    this.zoomLevel = newZoom;
    this.panOffset = { x: newX, y: newY };
    
    // 이벤트 발생
    this.eventBus.emit(CANVAS_EVENTS.ZOOM_CHANGE, { zoomLevel: this.zoomLevel });
    this.eventBus.emit(CANVAS_EVENTS.PAN_CHANGE, { panOffset: this.panOffset });
    
    // 렌더링
    this._renderImages();
  }

  /**
   * 패닝 오프셋 설정
   * @param {Object} offset - 새 패닝 오프셋
   */
  setPan(offset) {
    this.panOffset = offset;
    
    // 이벤트 발생
    this.eventBus.emit(CANVAS_EVENTS.PAN_CHANGE, { panOffset: this.panOffset });
    
    // 렌더링
    this._renderImages();
  }

  /**
   * 캔버스 클리어
   */
  clearCanvases() {
    if (this.leftContext) {
      this.leftContext.clearRect(0, 0, this.leftCanvas.width, this.leftCanvas.height);
    }
    
    if (this.rightContext) {
      this.rightContext.clearRect(0, 0, this.rightCanvas.width, this.rightCanvas.height);
    }
  }

  /**
   * 렌더링 품질 설정
   * @param {string} quality - 'low', 'medium', 'high' 중 하나
   */
  setRenderQuality(quality) {
    if (!['low', 'medium', 'high'].includes(quality)) {
      throw new Error('유효하지 않은 품질 설정입니다. "low", "medium", "high" 중 하나여야 합니다.');
    }
    
    this.renderQuality = quality;
    
    // 품질에 따른 스무딩 설정
    if (quality === 'low') {
      this._setImageSmoothing(false);
    } else {
      this._setImageSmoothing(true);
    }
    
    // 캔버스 크기 업데이트 (medium/high는 HiDPI 지원)
    this._updateCanvasSize(this.leftCanvas);
    this._updateCanvasSize(this.rightCanvas);
    
    // 이미지 다시 렌더링
    this._renderImages();
  }

  /**
   * 디버그 모드 토글
   * @param {boolean} enabled - 활성화 여부
   */
  setDebugMode(enabled) {
    this.debugMode = enabled;
    this._renderImages();
  }

  /**
   * 동기화 뷰 설정
   * @param {boolean} enabled - 활성화 여부
   */
  setSynchronizedView(enabled) {
    this.synchronizedView = enabled;
  }

  /**
   * 이벤트 리스너 설정
   * @private
   */
  _setupEventListeners() {
    // 클릭 이벤트 리스너 추가
    if (this.leftCanvas) {
      this.leftCanvas.addEventListener('click', this._boundClickHandler);
    }
    
    if (this.rightCanvas) {
      this.rightCanvas.addEventListener('click', this._boundClickHandler);
    }
    
    // 리사이즈 이벤트 리스너
    window.addEventListener('resize', this._handleResize.bind(this));
  }

  /**
   * 이벤트 리스너 제거
   * @private
   */
  removeEventListeners() {
    if (this.leftCanvas) {
      this.leftCanvas.removeEventListener('click', this._boundClickHandler);
    }
    
    if (this.rightCanvas) {
      this.rightCanvas.removeEventListener('click', this._boundClickHandler);
    }
    
    window.removeEventListener('resize', this._handleResize.bind(this));
  }

  /**
   * 캔버스 클릭 이벤트 핸들러
   * @param {MouseEvent} event - 클릭 이벤트
   * @private
   */
  _handleCanvasClick(event) {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    
    // 캔버스 내 좌표 계산
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    
    // 이미지 기준 좌표 계산 (줌 및 패닝 고려)
    const imageX = (x - this.panOffset.x) / this.zoomLevel;
    const imageY = (y - this.panOffset.y) / this.zoomLevel;
    
    // 좌/우 캔버스 식별
    const isLeftCanvas = canvas === this.leftCanvas;
    
    // 클릭 이벤트 발생
    this.eventBus.emit(CANVAS_EVENTS.CANVAS_CLICK, {
      canvasX: x,
      canvasY: y,
      imageX,
      imageY,
      isLeftCanvas,
      isRightCanvas: !isLeftCanvas
    });
  }

  /**
   * 윈도우 리사이즈 이벤트 핸들러
   * @private
   */
  _handleResize() {
    // 캔버스 크기 업데이트
    this._updateCanvasSize(this.leftCanvas);
    this._updateCanvasSize(this.rightCanvas);
    
    // 이벤트 발생
    this.eventBus.emit(CANVAS_EVENTS.CANVAS_RESIZE, {
      width: this.leftCanvas.width,
      height: this.leftCanvas.height
    });
    
    // 이미지 다시 렌더링
    this._renderImages();
  }

  /**
   * 캔버스 크기 업데이트 (HiDPI 디스플레이 지원)
   * @param {HTMLCanvasElement} canvas - 업데이트할 캔버스
   * @private
   */
  _updateCanvasSize(canvas) {
    if (!canvas) return;
    
    const parent = canvas.parentElement;
    if (!parent) return;
    
    // 부모 요소의 크기로 캔버스 조정
    const rect = parent.getBoundingClientRect();
    
    // CSS 픽셀 크기 설정
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    
    // 품질 설정에 따른 캔버스 버퍼 크기 조정
    let pixelRatio = 1;
    if (this.renderQuality === 'high') {
      pixelRatio = window.devicePixelRatio || 1;
    } else if (this.renderQuality === 'medium') {
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    }
    
    // 캔버스 버퍼 크기 설정
    canvas.width = Math.floor(rect.width * pixelRatio);
    canvas.height = Math.floor(rect.height * pixelRatio);
    
    // 스케일 설정
    const context = canvas.getContext('2d');
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }

  /**
   * 이미지 스무딩 설정
   * @param {boolean} enabled - 활성화 여부
   * @private
   */
  _setImageSmoothing(enabled) {
    [this.leftContext, this.rightContext].forEach(ctx => {
      if (!ctx) return;
      
      ctx.imageSmoothingEnabled = enabled;
      // 브라우저별 접두사 지원
      ctx.mozImageSmoothingEnabled = enabled;
      ctx.webkitImageSmoothingEnabled = enabled;
      ctx.msImageSmoothingEnabled = enabled;
      
      if (enabled && this.renderQuality === 'high') {
        ctx.imageSmoothingQuality = 'high';
      } else if (enabled && this.renderQuality === 'medium') {
        ctx.imageSmoothingQuality = 'medium';
      } else {
        ctx.imageSmoothingQuality = 'low';
      }
    });
  }

  /**
   * 이미지 렌더링
   * @private
   */
  _renderImages() {
    if (!this.leftContext || !this.rightContext) return;
    
    // 캔버스 클리어
    this.clearCanvases();
    
    // 왼쪽 이미지 렌더링
    if (this.leftImage) {
      this._renderImageToCanvas(this.leftImage, this.leftContext);
    }
    
    // 오른쪽 이미지 렌더링
    if (this.rightImage) {
      this._renderImageToCanvas(this.rightImage, this.rightContext);
    }
    
    // 디버그 오버레이 렌더링
    if (this.debugMode) {
      this._renderDebugOverlay();
    }
  }

  /**
   * 단일 이미지를 캔버스에 렌더링
   * @param {HTMLImageElement} image - 렌더링할 이미지
   * @param {CanvasRenderingContext2D} context - 렌더링할 컨텍스트
   * @private
   */
  _renderImageToCanvas(image, context) {
    const canvas = context.canvas;
    
    // 상태 저장
    context.save();
    
    // 스케일 및 패닝 적용
    context.translate(this.panOffset.x, this.panOffset.y);
    context.scale(this.zoomLevel, this.zoomLevel);
    
    // 이미지 센터링
    const centerX = (canvas.width / this.zoomLevel - image.width) / 2;
    const centerY = (canvas.height / this.zoomLevel - image.height) / 2;
    
    // 이미지 렌더링
    context.drawImage(image, centerX, centerY);
    
    // 상태 복원
    context.restore();
  }

  /**
   * 디버그 오버레이 렌더링
   * @private
   */
  _renderDebugOverlay() {
    [this.leftContext, this.rightContext].forEach(ctx => {
      if (!ctx) return;
      
      const canvas = ctx.canvas;
      
      // 상태 저장
      ctx.save();
      
      // 줌 및 변환 정보 표시
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(10, 10, 200, 60);
      
      ctx.font = '12px monospace';
      ctx.fillStyle = 'white';
      ctx.fillText(`Zoom: ${this.zoomLevel.toFixed(2)}x`, 20, 30);
      ctx.fillText(`Pan: ${Math.round(this.panOffset.x)}, ${Math.round(this.panOffset.y)}`, 20, 50);
      ctx.fillText(`Canvas: ${canvas.width}x${canvas.height}`, 20, 70);
      
      // 그리드 그리기
      if (this.zoomLevel > 3) {
        ctx.strokeStyle = 'rgba(255, 0, 0, 0.2)';
        ctx.lineWidth = 0.5;
        
        const gridSize = 10;
        const offsetX = this.panOffset.x % (gridSize * this.zoomLevel);
        const offsetY = this.panOffset.y % (gridSize * this.zoomLevel);
        
        // 세로선
        for (let x = offsetX; x < canvas.width; x += gridSize * this.zoomLevel) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, canvas.height);
          ctx.stroke();
        }
        
        // 가로선
        for (let y = offsetY; y < canvas.height; y += gridSize * this.zoomLevel) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(canvas.width, y);
          ctx.stroke();
        }
      }
      
      // 상태 복원
      ctx.restore();
    });
  }

  /**
   * 렌더링 루프
   * @param {number} timestamp - 타임스탬프
   * @private
   */
  _renderLoop(timestamp) {
    // FPS 제한
    const elapsed = timestamp - this.lastRenderTime;
    const fpsInterval = 1000 / this.fpsLimit;
    
    if (elapsed > fpsInterval) {
      this.lastRenderTime = timestamp - (elapsed % fpsInterval);
      this._renderImages();
    }
    
    // 다음 프레임 요청
    this.animationFrameId = requestAnimationFrame(this._renderLoop.bind(this));
  }

  /**
   * 캔버스 엘리먼트 참조 반환
   * @returns {Object} 캔버스 엘리먼트 참조
   */
  getCanvasElements() {
    return {
      leftCanvas: this.leftCanvas,
      rightCanvas: this.rightCanvas
    };
  }

  /**
   * 현재 뷰 상태 반환
   * @returns {Object} 뷰 상태 정보
   */
  getViewState() {
    return {
      zoomLevel: this.zoomLevel,
      panOffset: { ...this.panOffset },
      renderQuality: this.renderQuality
    };
  }
}

export default CanvasRenderer;