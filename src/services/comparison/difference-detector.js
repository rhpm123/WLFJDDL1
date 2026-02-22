/**
 * @fileoverview 이미지 간의 차이점을 픽셀 단위로 감지하는 클래스
 */

/**
 * 이미지 간의 차이점을 픽셀 단위로 감지하는 클래스
 */
export class DifferenceDetector {
  /**
   * DifferenceDetector 클래스 생성자
   * @param {Object} options - 설정 옵션
   * @param {number} options.threshold - 픽셀 차이를 감지하는 임계값 (기본값: 30)
   * @param {boolean} options.ignoreColors - 색상을 무시하고 밝기만으로 비교할지 여부 (기본값: false)
   */
  constructor(options = {}) {
    this.threshold = options.threshold || 30;
    this.ignoreColors = options.ignoreColors || false;
    this.chunkSize = 10000; // 한 번에 처리할 픽셀 수 (성능 최적화용)
  }

  /**
   * 두 이미지 데이터 간의 차이점 픽셀을 감지
   * @param {ImageData} imageData1 - 첫 번째 이미지 데이터
   * @param {ImageData} imageData2 - 두 번째 이미지 데이터
   * @returns {Promise<Array>} 감지된 차이점 배열 (각 항목은 {x, y, diff} 형식)
   */
  async detectDifferences(imageData1, imageData2) {
    const { width, height } = imageData1;
    const data1 = imageData1.data;
    const data2 = imageData2.data;
    const totalPixels = width * height;
    const diffPoints = [];
    
    // 긴 작업을 여러 청크로 나누어 비동기적으로 처리
    for (let startPixel = 0; startPixel < totalPixels; startPixel += this.chunkSize) {
      await new Promise(resolve => {
        setTimeout(() => {
          const endPixel = Math.min(startPixel + this.chunkSize, totalPixels);
          
          for (let i = startPixel; i < endPixel; i++) {
            const x = i % width;
            const y = Math.floor(i / width);
            const idx = i * 4;
            
            // 픽셀 차이 계산
            const diff = this._calculatePixelDifference(
              data1[idx], data1[idx + 1], data1[idx + 2],
              data2[idx], data2[idx + 1], data2[idx + 2]
            );
            
            // 임계값보다 차이가 클 경우 차이점으로 기록
            if (diff > this.threshold) {
              diffPoints.push({ x, y, diff });
            }
          }
          
          resolve();
        }, 0);
      });
    }
    
    return diffPoints;
  }

  /**
   * 두 픽셀 간의 차이값 계산
   * @private
   * @param {number} r1 - 첫 번째 픽셀의 R 값
   * @param {number} g1 - 첫 번째 픽셀의 G 값
   * @param {number} b1 - 첫 번째 픽셀의 B 값
   * @param {number} r2 - 두 번째 픽셀의 R 값
   * @param {number} g2 - 두 번째 픽셀의 G 값
   * @param {number} b2 - 두 번째 픽셀의 B 값
   * @returns {number} 픽셀 간 차이값
   */
  _calculatePixelDifference(r1, g1, b1, r2, g2, b2) {
    if (this.ignoreColors) {
      // 밝기만을 비교 (YUV 색상 공간의 Y 채널 사용)
      const y1 = 0.299 * r1 + 0.587 * g1 + 0.114 * b1;
      const y2 = 0.299 * r2 + 0.587 * g2 + 0.114 * b2;
      return Math.abs(y1 - y2);
    } else {
      // RGB 색상 차이의 유클리드 거리 계산
      return Math.sqrt(
        Math.pow(r1 - r2, 2) +
        Math.pow(g1 - g2, 2) +
        Math.pow(b1 - b2, 2)
      );
    }
  }

  /**
   * 특정 영역만 비교 (성능 최적화를 위해)
   * @param {ImageData} imageData1 - 첫 번째 이미지 데이터
   * @param {ImageData} imageData2 - 두 번째 이미지 데이터
   * @param {Object} region - 비교할 영역 {x, y, width, height}
   * @returns {Promise<Array>} 감지된 차이점 배열
   */
  async detectDifferencesInRegion(imageData1, imageData2, region) {
    const { width } = imageData1;
    const data1 = imageData1.data;
    const data2 = imageData2.data;
    const diffPoints = [];
    
    const startX = Math.max(0, region.x);
    const startY = Math.max(0, region.y);
    const endX = Math.min(width, region.x + region.width);
    const endY = Math.min(imageData1.height, region.y + region.height);
    
    return new Promise(resolve => {
      setTimeout(() => {
        for (let y = startY; y < endY; y++) {
          for (let x = startX; x < endX; x++) {
            const idx = (y * width + x) * 4;
            
            const diff = this._calculatePixelDifference(
              data1[idx], data1[idx + 1], data1[idx + 2],
              data2[idx], data2[idx + 1], data2[idx + 2]
            );
            
            if (diff > this.threshold) {
              diffPoints.push({ x, y, diff });
            }
          }
        }
        
        resolve(diffPoints);
      }, 0);
    });
  }

  /**
   * 설정 업데이트
   * @param {Object} options - 새 설정 옵션
   */
  updateConfig(options = {}) {
    if (options.threshold !== undefined) {
      this.threshold = options.threshold;
    }
    
    if (options.ignoreColors !== undefined) {
      this.ignoreColors = options.ignoreColors;
    }
  }
}
