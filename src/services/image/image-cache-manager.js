/**
 * image-cache-manager.js
 * 
 * 이미지 캐싱 시스템을 구현합니다.
 * LRU(Least Recently Used) 알고리즘을 기반으로 효율적인 이미지 캐시 관리를 제공합니다.
 */

import { logger } from '../../utils/common.js';

/**
 * 이미지 캐시 관리자 클래스
 * 이미지 캐시의 저장, 검색, 관리를 담당합니다.
 */
export class ImageCacheManager {
  /**
   * 이미지 캐시 관리자 생성자
   * @param {Object} options - 캐시 구성 옵션
   * @param {number} options.maxItems - 최대 캐시 항목 수 (기본값: 50)
   * @param {number} options.maxSizeMB - 최대 캐시 크기(MB) (기본값: 100)
   * @param {number} options.ttl - 캐시 항목 수명(밀리초) (기본값: 1시간)
   */
  constructor(options = {}) {
    this.cache = new Map(); // 캐시 저장소
    this.maxItems = options.maxItems || 50; // 최대 캐시 항목 수
    this.maxSize = (options.maxSizeMB || 100) * 1024 * 1024; // 최대 캐시 크기 (바이트)
    this.ttl = options.ttl || 3600000; // 캐시 항목 수명 (기본: 1시간)
    this.totalSize = 0; // 현재 캐시 총 크기 (바이트)
    
    // 주기적인 캐시 정리 설정 (10분마다)
    this.cleanupInterval = setInterval(() => this.cleanup(), 600000);
  }
  
  /**
   * 캐시에 이미지 추가
   * @param {string} key - 캐시 키 (일반적으로 이미지 URL)
   * @param {HTMLImageElement} image - 이미지 객체
   * @returns {boolean} 캐시 추가 성공 여부
   */
  set(key, image) {
    // 이미지 크기 추정
    const size = this.estimateImageSize(image);
    
    // 단일 이미지가 최대 크기보다 크면 캐시하지 않음
    if (size > this.maxSize) {
      logger.warn(`이미지가 최대 캐시 크기보다 큽니다. 캐시되지 않음: ${key} (${size} bytes)`);
      return false;
    }
    
    // 캐시가 가득 찼는지 확인하고 공간 확보
    if ((this.cache.size >= this.maxItems) || (this.totalSize + size > this.maxSize)) {
      this.makeRoom(size);
    }
    
    // 캐시에 이미지 추가
    this.cache.set(key, {
      image,
      timestamp: Date.now(),
      lastAccessed: Date.now(),
      hits: 1,
      size
    });
    
    // 총 크기 업데이트
    this.totalSize += size;
    
    logger.debug(`이미지가 캐시에 추가됨: ${key} (${(size / 1024).toFixed(2)} KB)`);
    return true;
  }
  
  /**
   * 캐시에서 이미지 가져오기
   * @param {string} key - 캐시 키 (이미지 URL)
   * @returns {HTMLImageElement|null} 이미지 객체 또는 null (캐시 미스)
   */
  get(key) {
    // 캐시에 항목이 없으면 null 반환
    if (!this.cache.has(key)) {
      return null;
    }
    
    const entry = this.cache.get(key);
    
    // TTL 확인 - 만료된 항목은 제거하고 null 반환
    if (Date.now() - entry.timestamp > this.ttl) {
      this.remove(key);
      return null;
    }
    
    // 접근 통계 업데이트
    entry.hits++;
    entry.lastAccessed = Date.now();
    
    // 이미지 반환
    return entry.image;
  }
  
  /**
   * 캐시에서 이미지 제거
   * @param {string} key - 캐시 키 (이미지 URL)
   * @returns {boolean} 제거 성공 여부
   */
  remove(key) {
    if (!this.cache.has(key)) {
      return false;
    }
    
    // 크기 업데이트
    const entry = this.cache.get(key);
    this.totalSize -= entry.size;
    
    // 캐시에서 제거
    this.cache.delete(key);
    
    logger.debug(`이미지가 캐시에서 제거됨: ${key}`);
    return true;
  }
  
  /**
   * 캐시 내 키 존재 여부 확인
   * @param {string} key - 캐시 키 (이미지 URL)
   * @returns {boolean} 존재 여부
   */
  has(key) {
    if (!this.cache.has(key)) {
      return false;
    }
    
    // TTL 확인 - 만료된 항목은 false 반환
    const entry = this.cache.get(key);
    if (Date.now() - entry.timestamp > this.ttl) {
      this.remove(key);
      return false;
    }
    
    return true;
  }
  
  /**
   * 캐시 비우기
   * @returns {void}
   */
  clear() {
    this.cache.clear();
    this.totalSize = 0;
    logger.info('이미지 캐시가 비워졌습니다.');
  }
  
  /**
   * 캐시 공간 확보
   * @param {number} neededSize - 필요한 바이트 수
   * @private
   */
  makeRoom(neededSize) {
    if (this.cache.size === 0) {
      return;
    }
    
    // LRU 방식으로 정렬된 캐시 항목 목록 생성
    const entries = Array.from(this.cache.entries())
      .sort((a, b) => {
        // 히트 횟수가 가장 적은 항목부터
        if (a[1].hits !== b[1].hits) {
          return a[1].hits - b[1].hits;
        }
        // 히트 횟수가 같으면 가장 오래전에 액세스된 항목부터
        return a[1].lastAccessed - b[1].lastAccessed;
      });
    
    // 필요한 공간을 확보할 때까지 항목 제거
    let removedCount = 0;
    for (const [key, entry] of entries) {
      this.remove(key);
      removedCount++;
      
      // 충분한 공간이 확보되었거나 캐시가 비어있으면 중단
      if (this.totalSize + neededSize <= this.maxSize || this.cache.size === 0) {
        break;
      }
    }
    
    logger.debug(`캐시 공간 확보: ${removedCount}개 항목 제거됨, 현재 크기: ${(this.totalSize / (1024 * 1024)).toFixed(2)} MB`);
  }
  
  /**
   * 만료된 캐시 항목 정리
   * @private
   */
  cleanup() {
    if (this.cache.size === 0) {
      return;
    }
    
    const now = Date.now();
    let removedCount = 0;
    
    // 만료된 항목 제거
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > this.ttl) {
        this.remove(key);
        removedCount++;
      }
    }
    
    if (removedCount > 0) {
      logger.debug(`캐시 자동 정리: ${removedCount}개 만료 항목 제거됨`);
    }
  }
  
  /**
   * 이미지 크기 추정 (메모리 사용량)
   * @param {HTMLImageElement} image - 이미지 객체
   * @returns {number} 추정 크기 (바이트)
   * @private
   */
  estimateImageSize(image) {
    // 기본적으로 이미지 크기 = 가로 * 세로 * 4 (RGBA)
    return image.width * image.height * 4;
  }
  
  /**
   * 캐시 통계 정보 반환
   * @returns {Object} 캐시 통계 객체
   */
  getStats() {
    const now = Date.now();
    let oldestEntry = now;
    let newestEntry = 0;
    let minHits = Number.MAX_SAFE_INTEGER;
    let maxHits = 0;
    
    this.cache.forEach(entry => {
      if (entry.timestamp < oldestEntry) {
        oldestEntry = entry.timestamp;
      }
      if (entry.timestamp > newestEntry) {
        newestEntry = entry.timestamp;
      }
      if (entry.hits < minHits) {
        minHits = entry.hits;
      }
      if (entry.hits > maxHits) {
        maxHits = entry.hits;
      }
    });
    
    return {
      count: this.cache.size,
      maxItems: this.maxItems,
      totalSize: this.totalSize,
      totalSizeMB: (this.totalSize / (1024 * 1024)).toFixed(2),
      maxSizeMB: (this.maxSize / (1024 * 1024)).toFixed(2),
      capacityUsed: this.cache.size > 0 ? ((this.totalSize / this.maxSize) * 100).toFixed(2) + '%' : '0%',
      oldestEntryAge: this.cache.size > 0 ? Math.floor((now - oldestEntry) / 1000) + '초' : 'N/A',
      newestEntryAge: this.cache.size > 0 ? Math.floor((now - newestEntry) / 1000) + '초' : 'N/A',
      minHits: this.cache.size > 0 ? minHits : 0,
      maxHits: maxHits,
      ttl: this.ttl / 1000 + '초'
    };
  }
  
  /**
   * 캐시의 모든 키 반환
   * @returns {string[]} 캐시 키 배열
   */
  getKeys() {
    return Array.from(this.cache.keys());
  }
  
  /**
   * 캐시 관리자 폐기
   */
  dispose() {
    // 정리 인터벌 제거
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    
    // 캐시 비우기
    this.clear();
    
    logger.info('이미지 캐시 관리자가 폐기되었습니다.');
  }
}

export default ImageCacheManager;