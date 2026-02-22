/**
 * image-loader.js
 * 
 * 비동기 이미지 로딩 및 캐싱 시스템을 구현합니다.
 * 효율적인 이미지 로딩과 메모리 관리를 위한 기능을 제공합니다.
 */

import { EventBus } from '../../core/event-bus.js';
import { ModuleInterface } from '../../core/module-interface.js';
import { logger } from '../../utils/common.js';
import ImageCacheManager from './image-cache-manager.js';

// 이벤트 상수 정의
export const IMAGE_EVENTS = {
  LOAD_START: 'image:load:start',
  LOAD_PROGRESS: 'image:load:progress', 
  LOAD_SUCCESS: 'image:load:success',
  LOAD_ERROR: 'image:load:error',
  CACHE_UPDATED: 'image:cache:updated',
  CACHE_CLEARED: 'image:cache:cleared',
  PRELOAD_COMPLETE: 'image:preload:complete'
};

/**
 * 이미지 로더 클래스
 * 이미지의 비동기 로딩, 캐싱, 프리로딩 등을 관리합니다.
 */
export class ImageLoader extends ModuleInterface {
  constructor() {
    super('ImageLoader');
    this.cacheManager = new ImageCacheManager({
      maxItems: 50,
      maxSizeMB: 100, // 최대 100MB 캐시
      ttl: 3600000 // 1시간
    });
    this.loadingImages = new Map(); // 현재 로딩 중인 이미지 추적
    this.retryCount = 3; // 로딩 실패 시 재시도 횟수
    this.retryDelay = 1000; // 재시도 간 딜레이 (밀리초)
    this.eventBus = null; // 이벤트 버스 인스턴스
  }

  /**
   * 모듈 초기화 (ModuleInterface 구현)
   * @param {Object} dependencies - 의존성 객체 (EventBus 포함)
   */
  async initialize(dependencies) {
    try {
      if (!dependencies || !dependencies.eventBus) {
        throw new Error('ImageLoader 초기화에 필요한 의존성이 제공되지 않았습니다.');
      }
      
      this.eventBus = dependencies.eventBus;
      logger.info('ImageLoader 모듈이 초기화되었습니다.');
      return true;
    } catch (error) {
      logger.error('ImageLoader 초기화 중 오류 발생:', error);
      return false;
    }
  }

  /**
   * 모듈 실행 (ModuleInterface 구현)
   */
  async execute() {
    try {
      // 실행 시 필요한 추가 설정이 있다면 여기에 구현
      logger.info('ImageLoader 모듈이 실행되었습니다.');
      return true;
    } catch (error) {
      logger.error('ImageLoader 실행 중 오류 발생:', error);
      return false;
    }
  }

  /**
   * 모듈 제거 (ModuleInterface 구현)
   */
  async dispose() {
    try {
      this.clearCache();
      this.loadingImages.clear();
      
      // ImageCacheManager 정리
      if (this.cacheManager) {
        this.cacheManager.dispose();
      }
      
      logger.info('ImageLoader 모듈이 제거되었습니다.');
      return true;
    } catch (error) {
      logger.error('ImageLoader 제거 중 오류 발생:', error);
      return false;
    }
  }

  /**
   * 단일 이미지 로드 (Promise 기반)
   * @param {string} src - 이미지 URL
   * @param {Object} options - 옵션 객체
   * @param {boolean} options.useCache - 캐시 사용 여부 (기본값: true)
   * @param {boolean} options.highPriority - 높은 우선순위 여부 (기본값: false)
   * @returns {Promise<HTMLImageElement>} 로드된 이미지 객체
   */
  loadImage(src, options = {}) {
    const { useCache = true, highPriority = false } = options;
    
    // 이미 로딩 중인 이미지인 경우 기존 프로미스 반환
    if (this.loadingImages.has(src)) {
      return this.loadingImages.get(src);
    }
    
    // 캐시에 있고 캐시 사용을 원하는 경우 캐시에서 반환
    if (useCache && this.cacheManager.has(src)) {
      logger.debug(`캐시에서 이미지 로드: ${src}`);
      // cacheManager.get은 내부적으로 히트 카운트와 lastAccessed를 업데이트함
      const cachedImage = this.cacheManager.get(src);
      if (cachedImage) {
        return Promise.resolve(cachedImage);
      }
    }
    
    // 새 이미지 로딩 프로미스 생성
    const loadPromise = new Promise((resolve, reject) => {
      this.eventBus.emit(IMAGE_EVENTS.LOAD_START, { src });
      
      const img = new Image();
      let attempts = 0;
      
      const tryLoad = () => {
        attempts++;
        
        const onLoad = () => {
          // 이벤트 리스너 제거
          cleanup();
          
          // 캐시에 이미지 저장
          if (useCache) {
            this.cacheImage(src, img);
          }
          
          // 로딩 중인 이미지 목록에서 제거
          this.loadingImages.delete(src);
          
          // 로딩 성공 이벤트 발생
          this.eventBus.emit(IMAGE_EVENTS.LOAD_SUCCESS, { 
            src, 
            image: img,
            width: img.width,
            height: img.height
          });
          
          resolve(img);
        };
        
        const onError = () => {
          // 최대 재시도 횟수 이내인 경우 재시도
          if (attempts < this.retryCount) {
            logger.warn(`이미지 로드 실패, 재시도 중 (${attempts}/${this.retryCount}): ${src}`);
            // 이벤트 리스너 제거
            cleanup();
            // 지정된 딜레이 후 재시도
            setTimeout(tryLoad, this.retryDelay);
          } else {
            // 최대 재시도 횟수를 초과한 경우 오류 발생
            cleanup();
            this.loadingImages.delete(src);
            const error = new Error(`이미지 로드 실패 (${this.retryCount}회 시도): ${src}`);
            this.eventBus.emit(IMAGE_EVENTS.LOAD_ERROR, { src, error });
            reject(error);
          }
        };
        
        const cleanup = () => {
          img.removeEventListener('load', onLoad);
          img.removeEventListener('error', onError);
        };
        
        // 이벤트 리스너 등록
        img.addEventListener('load', onLoad);
        img.addEventListener('error', onError);
        
        // 크로스 오리진 설정 (필요한 경우)
        img.crossOrigin = 'anonymous';
        
        // 이미지 로딩 시작
        img.src = src;
      };
      
      // 로딩 시작
      tryLoad();
    });
    
    // 로딩 중인 이미지 맵에 추가
    this.loadingImages.set(src, loadPromise);
    
    // 높은 우선순위가 아닌 경우 이미지 로딩 후 메모리 정리
    if (!highPriority) {
      loadPromise.finally(() => this.manageCache());
    }
    
    return loadPromise;
  }

  /**
   * 여러 이미지 동시 로드
   * @param {string[]} sources - 이미지 URL 배열
   * @param {Object} options - 옵션 객체
   * @returns {Promise<Map<string, HTMLImageElement>>} 로드된 이미지 맵
   */
  loadImages(sources, options = {}) {
    const imagePromises = sources.map(src => {
      return this.loadImage(src, options)
        .then(img => [src, img])
        .catch(error => {
          logger.error(`이미지 로드 실패: ${src}`, error);
          return [src, null]; // 실패한 이미지는 null로 설정
        });
    });
    
    return Promise.all(imagePromises)
      .then(results => {
        // 이미지 맵 생성
        const imagesMap = new Map();
        results.forEach(([src, img]) => {
          if (img) {
            imagesMap.set(src, img);
          }
        });
        
        const successCount = imagesMap.size;
        const totalCount = sources.length;
        
        logger.info(`이미지 로드 완료: ${successCount}/${totalCount} 성공`);
        
        // 이미지 맵 반환
        return imagesMap;
      });
  }

  /**
   * 이미지 프리로딩
   * @param {string[]} sources - 프리로드할 이미지 URL 배열
   * @param {Object} options - 옵션 객체
   * @returns {Promise<void>} 프리로딩 완료 시 해결되는 프로미스
   */
  preloadImages(sources, options = {}) {
    if (!sources || sources.length === 0) {
      return Promise.resolve();
    }
    
    let loaded = 0;
    const total = sources.length;
    
    return new Promise((resolve) => {
      const onProgress = () => {
        loaded++;
        // 진행 상황 이벤트 발생
        this.eventBus.emit(IMAGE_EVENTS.LOAD_PROGRESS, {
          loaded,
          total,
          percentage: Math.round((loaded / total) * 100)
        });
        
        // 모든 이미지 로드 완료 시
        if (loaded === total) {
          this.eventBus.emit(IMAGE_EVENTS.PRELOAD_COMPLETE, {
            loadedCount: loaded,
            totalCount: total
          });
          resolve();
        }
      };
      
      // 각 이미지 로드 시작
      sources.forEach(src => {
        this.loadImage(src, options)
          .then(() => onProgress())
          .catch(() => onProgress()); // 로드 실패해도 카운트 증가
      });
    });
  }

  /**
   * 이미지를 캐시에 저장
   * @param {string} src - 이미지 URL
   * @param {HTMLImageElement} img - 이미지 객체
   * @private
   */
  cacheImage(src, img) {
    // ImageCacheManager를 사용하여 이미지 저장
    const success = this.cacheManager.set(src, img);
    
    // 캐시 업데이트 이벤트 발생
    if (success) {
      const stats = this.cacheManager.getStats();
      this.eventBus.emit(IMAGE_EVENTS.CACHE_UPDATED, {
        cacheSize: stats.count,
        cachedUrls: this.cacheManager.getKeys()
      });
    }
  }

  /**
   * 캐시 크기 및 상태 관리
   * @private
   * @returns {void}
   */
  manageCache() {
    // ImageCacheManager는 자체적으로 공간 관리 기능을 제공하므로
    // 추가 작업이 필요하지 않습니다.
    // 필요한 경우 cacheManager.getStats()로 상태 확인 가능
    const stats = this.cacheManager.getStats();
    logger.debug(`캐시 상태: ${stats.count}/${stats.maxItems} 항목, ${stats.totalSizeMB}MB 사용 중`);
  }

  /**
   * 캐시 전체 비우기
   */
  clearCache() {
    this.cacheManager.clear();
    this.eventBus.emit(IMAGE_EVENTS.CACHE_CLEARED);
    logger.info('이미지 캐시가 비워졌습니다.');
  }

  /**
   * 특정 이미지를 캐시에서 제거
   * @param {string} src - 제거할 이미지 URL
   * @returns {boolean} 제거 성공 여부
   */
  removeFromCache(src) {
    const removed = this.cacheManager.remove(src);
    if (removed) {
      const stats = this.cacheManager.getStats();
      this.eventBus.emit(IMAGE_EVENTS.CACHE_UPDATED, {
        cacheSize: stats.count,
        cachedUrls: this.cacheManager.getKeys()
      });
      logger.debug(`이미지가 캐시에서 제거되었습니다: ${src}`);
    }
    return removed;
  }

  /**
   * 이미지 크기 추정 (메모리 관리용)
   * @param {HTMLImageElement} img - 이미지 객체
   * @returns {number} 추정 크기 (바이트)
   * @private
   */
  estimateImageSize(img) {
    // ImageCacheManager의 estimateImageSize 활용
    return this.cacheManager.estimateImageSize(img);
  }

  /**
   * 현재 캐시 상태 정보 반환
   * @returns {Object} 캐시 상태 정보
   */
  getCacheStats() {
    // ImageCacheManager의 getStats 메서드를 활용하여 캐시 상태 정보 반환
    return this.cacheManager.getStats();
  }

  /**
   * 캐시에 특정 이미지가 있는지 확인
   * @param {string} src - 확인할 이미지 URL
   * @returns {boolean} 캐시 존재 여부
   */
  isImageCached(src) {
    return this.cacheManager.has(src);
  }

  /**
   * 이미지 로드 상태 확인
   * @param {string} src - 확인할 이미지 URL
   * @returns {string} 로드 상태 ('cached', 'loading', 'not-loaded')
   */
  getImageStatus(src) {
    if (this.cacheManager.has(src)) {
      return 'cached';
    }
    if (this.loadingImages.has(src)) {
      return 'loading';
    }
    return 'not-loaded';
  }
}

export default ImageLoader;