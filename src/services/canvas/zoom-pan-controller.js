/**
 * zoom-pan-controller.js
 * 
 * 캔버스 확대/축소 및 패닝 인터랙션을 관리합니다.
 * 마우스, 터치 및 키보드 인터랙션을 지원합니다.
 */

import { ModuleInterface } from '../../core/module-interface.js';
import { logger } from '../../utils/common.js';
import { CANVAS_EVENTS } from './canvas-renderer.js';

/**
 * 줌 및 패닝 컨트롤러 클래스
 * 캔버스 인터랙션(확대/축소, 패닝)을 관리합니다.
 */
export class ZoomPanController extends ModuleInterface {
  /**
   * 줌 및 패닝 컨트롤러 생성자
   */
  constructor() {
    super('ZoomPanController');
    this.eventBus = null;
    this.canvasRenderer = null;
    
    // 마우스 상태 추적
    this.isPanning = false;
    this.lastMousePosition = { x: 0, y: 0 };
    
    // 터치 상태 추적
    this.initialTouchDistance = 0;
    this.lastTouchZoomLevel = 1;
    
    // 인터랙션 설정
    this.zoomSpeed = 0.1;
    this.minZoom = 0.1;
    this.maxZoom = 5;
    this.smoothZoom = true;
    this.zoomAnimationDuration = 300; // 밀리초
    
    // 이벤트 핸들러 바인딩
    this._boundHandleWheel = this._handleWheel.bind(this);
    this._boundHandleMouseDown = this._handleMouseDown.bind(this);
    this._boundHandleMouseMove = this._handleMouseMove.bind(this);
    this._boundHandleMouseUp = this._handleMouseUp.bind(this);
    this._boundHandleTouchStart = this._handleTouchStart.bind(this);
    this._boundHandleTouchMove = this._handleTouchMove.bind(this);
    this._boundHandleTouchEnd = this._handleTouchEnd.bind(this);
    this._boundHandleKeyDown = this._handleKeyDown.bind(this);
    this._boundHandleDoubleClick = this._handleDoubleClick.bind(this);
  }

  /**
   * 모듈 초기화
   * @param {Object} dependencies - 의존성 객체
   */
  async initialize(dependencies) {
    try {
      if (!dependencies || !dependencies.eventBus || !dependencies.canvasRenderer) {
        throw new Error('ZoomPanController 초기화에 필요한 의존성이 제공되지 않았습니다.');
      }
      
      this.eventBus = dependencies.eventBus;
      this.canvasRenderer = dependencies.canvasRenderer;
      
      logger.info('ZoomPanController 모듈이 초기화되었습니다.');
      return true;
    } catch (error) {
      logger.error('ZoomPanController 초기화 중 오류 발생:', error);
      return false;
    }
  }

  /**
   * 모듈 실행
   */
  async execute() {
    try {
      const { leftCanvas, rightCanvas } = this.canvasRenderer.getCanvasElements();
      this.setupEventListeners(leftCanvas, rightCanvas);
      
      logger.info('ZoomPanController 모듈이 실행되었습니다.');
      return true;
    } catch (error) {
      logger.error('ZoomPanController 실행 중 오류 발생:', error);
      return false;
    }
  }

  /**
   * 모듈 제거
   */
  async dispose() {
    try {
      const { leftCanvas, rightCanvas } = this.canvasRenderer.getCanvasElements();
      this.removeEventListeners(leftCanvas, rightCanvas);
      
      logger.info('ZoomPanController 모듈이 제거되었습니다.');
      return true;
    } catch (error) {
      logger.error('ZoomPanController 제거 중 오류 발생:', error);
      return false;
    }
  }

  /**
   * 이벤트 리스너 설정
   * @param {HTMLCanvasElement} leftCanvas - 왼쪽 캔버스 엘리먼트
   * @param {HTMLCanvasElement} rightCanvas - 오른쪽 캔버스 엘리먼트
   */
  setupEventListeners(leftCanvas, rightCanvas) {
    if (!leftCanvas || !rightCanvas) {
      logger.warn('캔버스 엘리먼트가 제공되지 않았습니다.');
      return;
    }
    
    // 마우스 이벤트 리스너
    [leftCanvas, rightCanvas].forEach(canvas => {
      // 마우스 이벤트
      canvas.addEventListener('wheel', this._boundHandleWheel, { passive: false });
      canvas.addEventListener('mousedown', this._boundHandleMouseDown);
      canvas.addEventListener('dblclick', this._boundHandleDoubleClick);
      
      // 터치 이벤트
      canvas.addEventListener('touchstart', this._boundHandleTouchStart, { passive: false });
      canvas.addEventListener('touchmove', this._boundHandleTouchMove, { passive: false });
      canvas.addEventListener('touchend', this._boundHandleTouchEnd);
    });
    
    // 글로벌 이벤트 리스너
    window.addEventListener('mousemove', this._boundHandleMouseMove);
    window.addEventListener('mouseup', this._boundHandleMouseUp);
    window.addEventListener('keydown', this._boundHandleKeyDown);
    
    logger.debug('줌/패닝 이벤트 리스너가 설정되었습니다.');
  }

  /**
   * 이벤트 리스너 제거
   * @param {HTMLCanvasElement} leftCanvas - 왼쪽 캔버스 엘리먼트
   * @param {HTMLCanvasElement} rightCanvas - 오른쪽 캔버스 엘리먼트
   */
  removeEventListeners(leftCanvas, rightCanvas) {
    if (!leftCanvas || !rightCanvas) return;
    
    // 마우스 이벤트 리스너 제거
    [leftCanvas, rightCanvas].forEach(canvas => {
      canvas.removeEventListener('wheel', this._boundHandleWheel);
      canvas.removeEventListener('mousedown', this._boundHandleMouseDown);
      canvas.removeEventListener('dblclick', this._boundHandleDoubleClick);
      
      canvas.removeEventListener('touchstart', this._boundHandleTouchStart);
      canvas.removeEventListener('touchmove', this._boundHandleTouchMove);
      canvas.removeEventListener('touchend', this._boundHandleTouchEnd);
    });
    
    // 글로벌 이벤트 리스너 제거
    window.removeEventListener('mousemove', this._boundHandleMouseMove);
    window.removeEventListener('mouseup', this._boundHandleMouseUp);
    window.removeEventListener('keydown', this._boundHandleKeyDown);
    
    logger.debug('줌/패닝 이벤트 리스너가 제거되었습니다.');
  }

  /**
   * 인터랙션 설정 업데이트
   * @param {Object} options - 설정 옵션
   */
  updateSettings(options = {}) {
    if (options.zoomSpeed !== undefined) {
      this.zoomSpeed = options.zoomSpeed;
    }
    
    if (options.minZoom !== undefined) {
      this.minZoom = Math.max(0.1, options.minZoom);
    }
    
    if (options.maxZoom !== undefined) {
      this.maxZoom = Math.min(10, options.maxZoom);
    }
    
    if (options.smoothZoom !== undefined) {
      this.smoothZoom = options.smoothZoom;
    }
    
    if (options.zoomAnimationDuration !== undefined) {
      this.zoomAnimationDuration = options.zoomAnimationDuration;
    }
    
    logger.debug('줌/패닝 설정이 업데이트되었습니다:', options);
  }

  /**
   * 마우스 휠 이벤트 핸들러
   * @param {WheelEvent} event - 휠 이벤트
   * @private
   */
  _handleWheel(event) {
    event.preventDefault();
    
    // 현재 줌 레벨 가져오기
    const { zoomLevel } = this.canvasRenderer.getViewState();
    
    // 줌 방향 확인 및 새 줌 레벨 계산
    const delta = -Math.sign(event.deltaY) * this.zoomSpeed;
    let newZoom = zoomLevel * (1 + delta);
    
    // 줌 범위 제한
    newZoom = Math.max(this.minZoom, Math.min(this.maxZoom, newZoom));
    
    // 휠 이벤트 발생 위치를 줌 중심점으로 사용
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    
    // 줌 적용
    if (this.smoothZoom) {
      this._animateZoom(zoomLevel, newZoom, { x, y });
    } else {
      this.canvasRenderer.setZoom(newZoom, { x, y });
    }
  }

  /**
   * 줌 애니메이션
   * @param {number} startZoom - 시작 줌 레벨
   * @param {number} endZoom - 종료 줌 레벨
   * @param {Object} point - 줌 중심점
   * @private
   */
  _animateZoom(startZoom, endZoom, point) {
    const startTime = performance.now();
    
    const animate = (time) => {
      const elapsed = time - startTime;
      const progress = Math.min(elapsed / this.zoomAnimationDuration, 1);
      
      // 이징 함수 (ease-out)
      const easedProgress = 1 - Math.pow(1 - progress, 2);
      
      // 현재 줌 레벨 계산
      const currentZoom = startZoom + (endZoom - startZoom) * easedProgress;
      
      // 줌 적용
      this.canvasRenderer.setZoom(currentZoom, point);
      
      // 애니메이션 계속
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };
    
    requestAnimationFrame(animate);
  }

  /**
   * 마우스 다운 이벤트 핸들러
   * @param {MouseEvent} event - 마우스 이벤트
   * @private
   */
  _handleMouseDown(event) {
    // 중간 버튼(휠) 또는 오른쪽 버튼 클릭 시 패닝 활성화
    if (event.button === 1 || event.button === 2 || (event.button === 0 && event.altKey)) {
      this.isPanning = true;
      this.lastMousePosition = { x: event.clientX, y: event.clientY };
      
      // 컨텍스트 메뉴 방지 (오른쪽 클릭)
      if (event.button === 2) {
        event.preventDefault();
        event.stopPropagation();
      }
      
      // 커서 변경
      event.currentTarget.style.cursor = 'grabbing';
    }
  }

  /**
   * 마우스 이동 이벤트 핸들러
   * @param {MouseEvent} event - 마우스 이벤트
   * @private
   */
  _handleMouseMove(event) {
    if (!this.isPanning) return;
    
    const { panOffset } = this.canvasRenderer.getViewState();
    
    // 마우스 이동량 계산
    const dx = event.clientX - this.lastMousePosition.x;
    const dy = event.clientY - this.lastMousePosition.y;
    
    // 패닝 적용
    const newOffset = {
      x: panOffset.x + dx,
      y: panOffset.y + dy
    };
    
    this.canvasRenderer.setPan(newOffset);
    
    // 새 마우스 위치 저장
    this.lastMousePosition = { x: event.clientX, y: event.clientY };
  }

  /**
   * 마우스 업 이벤트 핸들러
   * @private
   */
  _handleMouseUp() {
    if (this.isPanning) {
      this.isPanning = false;
      
      // 커서 원래대로
      const { leftCanvas, rightCanvas } = this.canvasRenderer.getCanvasElements();
      if (leftCanvas) leftCanvas.style.cursor = 'default';
      if (rightCanvas) rightCanvas.style.cursor = 'default';
    }
  }

  /**
   * 터치 시작 이벤트 핸들러
   * @param {TouchEvent} event - 터치 이벤트
   * @private
   */
  _handleTouchStart(event) {
    event.preventDefault();
    
    if (event.touches.length === 1) {
      // 싱글 터치 (패닝)
      const touch = event.touches[0];
      this.isPanning = true;
      this.lastMousePosition = { x: touch.clientX, y: touch.clientY };
    } else if (event.touches.length === 2) {
      // 멀티 터치 (핀치 줌)
      const touch1 = event.touches[0];
      const touch2 = event.touches[1];
      
      // 두 터치 포인트 사이의 거리 계산
      this.initialTouchDistance = Math.hypot(
        touch1.clientX - touch2.clientX,
        touch1.clientY - touch2.clientY
      );
      
      // 현재 줌 레벨 저장
      this.lastTouchZoomLevel = this.canvasRenderer.getViewState().zoomLevel;
    }
  }

  /**
   * 터치 이동 이벤트 핸들러
   * @param {TouchEvent} event - 터치 이벤트
   * @private
   */
  _handleTouchMove(event) {
    event.preventDefault();
    
    if (event.touches.length === 1 && this.isPanning) {
      // 싱글 터치 (패닝)
      const touch = event.touches[0];
      const { panOffset } = this.canvasRenderer.getViewState();
      
      // 터치 이동량 계산
      const dx = touch.clientX - this.lastMousePosition.x;
      const dy = touch.clientY - this.lastMousePosition.y;
      
      // 패닝 적용
      const newOffset = {
        x: panOffset.x + dx,
        y: panOffset.y + dy
      };
      
      this.canvasRenderer.setPan(newOffset);
      
      // 새 터치 위치 저장
      this.lastMousePosition = { x: touch.clientX, y: touch.clientY };
    } else if (event.touches.length === 2) {
      // 멀티 터치 (핀치 줌)
      const touch1 = event.touches[0];
      const touch2 = event.touches[1];
      
      // 두 터치 포인트 사이의 새 거리 계산
      const currentDistance = Math.hypot(
        touch1.clientX - touch2.clientX,
        touch1.clientY - touch2.clientY
      );
      
      // 거리 비율로 줌 레벨 계산
      const scale = currentDistance / this.initialTouchDistance;
      const newZoom = this.lastTouchZoomLevel * scale;
      
      // 줌 범위 제한
      const limitedZoom = Math.max(this.minZoom, Math.min(this.maxZoom, newZoom));
      
      // 줌 중심점 (두 터치 사이의 중간점)
      const rect = event.currentTarget.getBoundingClientRect();
      const centerX = (touch1.clientX + touch2.clientX) / 2 - rect.left;
      const centerY = (touch1.clientY + touch2.clientY) / 2 - rect.top;
      
      // 줌 적용
      this.canvasRenderer.setZoom(limitedZoom, { x: centerX, y: centerY });
    }
  }

  /**
   * 터치 종료 이벤트 핸들러
   * @private
   */
  _handleTouchEnd() {
    this.isPanning = false;
    this.initialTouchDistance = 0;
  }

  /**
   * 키 다운 이벤트 핸들러 (키보드 단축키)
   * @param {KeyboardEvent} event - 키보드 이벤트
   * @private
   */
  _handleKeyDown(event) {
    const { zoomLevel, panOffset } = this.canvasRenderer.getViewState();
    
    // 초기화 (R 키)
    if (event.key === 'r' || event.key === 'R') {
      this.canvasRenderer.resetView();
      return;
    }
    
    // 줌 인/아웃 (+ / - 키)
    if (event.key === '+' || event.key === '=') {
      const newZoom = zoomLevel * (1 + this.zoomSpeed);
      this.canvasRenderer.setZoom(Math.min(this.maxZoom, newZoom));
      return;
    }
    
    if (event.key === '-' || event.key === '_') {
      const newZoom = zoomLevel * (1 - this.zoomSpeed);
      this.canvasRenderer.setZoom(Math.max(this.minZoom, newZoom));
      return;
    }
    
    // 방향키를 이용한 패닝
    const panStep = 30 / zoomLevel;
    let dx = 0;
    let dy = 0;
    
    if (event.key === 'ArrowLeft') dx = panStep;
    else if (event.key === 'ArrowRight') dx = -panStep;
    else if (event.key === 'ArrowUp') dy = panStep;
    else if (event.key === 'ArrowDown') dy = -panStep;
    
    if (dx !== 0 || dy !== 0) {
      const newOffset = {
        x: panOffset.x + dx,
        y: panOffset.y + dy
      };
      
      this.canvasRenderer.setPan(newOffset);
    }
  }

  /**
   * 더블 클릭 이벤트 핸들러
   * @param {MouseEvent} event - 마우스 이벤트
   * @private
   */
  _handleDoubleClick(event) {
    const { zoomLevel } = this.canvasRenderer.getViewState();
    
    // 더블 클릭 위치를 중심으로 줌 토글
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    
    // 줌 레벨 토글 (확대/축소/리셋)
    let newZoom;
    if (zoomLevel < 2) {
      newZoom = 2; // 확대
    } else if (zoomLevel >= 2) {
      newZoom = 1; // 원래 크기로
    }
    
    // 줌 애니메이션 적용
    this._animateZoom(zoomLevel, newZoom, { x, y });
  }
}

export default ZoomPanController;