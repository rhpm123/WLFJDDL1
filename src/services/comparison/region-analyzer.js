/**
 * @fileoverview 감지된 차이점을 분석하여 의미 있는 영역으로 그룹화하는 클래스
 */

/**
 * 감지된 차이점을 분석하여 의미 있는 영역으로 그룹화하는 클래스
 */
export class RegionAnalyzer {
  /**
   * RegionAnalyzer 클래스 생성자
   * @param {Object} options - 설정 옵션
   * @param {number} options.minDiffSize - 감지할 최소 차이점 크기 (픽셀 수, 기본값: 10)
   * @param {number} options.maxRegionCount - 반환할 최대 영역 수 (기본값: 20)
   */
  constructor(options = {}) {
    this.minDiffSize = options.minDiffSize || 10;
    this.maxRegionCount = options.maxRegionCount || 20;
  }

  /**
   * 인접한 차이점들을 그룹화하여 차이 영역 계산
   * @param {Array} diffPoints - 차이점 배열 ({x, y, diff} 형식)
   * @param {number} width - 이미지 너비
   * @param {number} height - 이미지 높이
   * @returns {Array} 차이 영역 배열
   */
  analyzeRegions(diffPoints, width, height) {
    if (!diffPoints.length) {
      return [];
    }

    // 방문한 픽셀 표시를 위한 맵 생성
    const visited = new Map();
    diffPoints.forEach(point => {
      const key = `${point.x},${point.y}`;
      visited.set(key, false);
    });

    const regions = [];

    // 너비 우선 탐색(BFS)으로 연결된 차이점들을 영역으로 그룹화
    for (const point of diffPoints) {
      const key = `${point.x},${point.y}`;
      
      // 이미 방문한 픽셀은 건너뜀
      if (visited.get(key)) {
        continue;
      }
      
      // 새로운 차이 영역 생성
      const region = {
        points: [],
        minX: point.x,
        minY: point.y,
        maxX: point.x,
        maxY: point.y,
        avgDiff: 0
      };
      
      // BFS 큐 초기화
      const queue = [point];
      visited.set(key, true);
      
      let totalDiff = 0;
      
      // BFS로 연결된 모든 차이점 탐색
      while (queue.length > 0) {
        const current = queue.shift();
        region.points.push(current);
        totalDiff += current.diff;
        
        // 영역의 경계 업데이트
        region.minX = Math.min(region.minX, current.x);
        region.minY = Math.min(region.minY, current.y);
        region.maxX = Math.max(region.maxX, current.x);
        region.maxY = Math.max(region.maxY, current.y);
        
        // 8방향 인접 픽셀 확인
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            
            const nx = current.x + dx;
            const ny = current.y + dy;
            
            // 이미지 경계 확인
            if (nx < 0 || nx >= width || ny < 0 || ny >= height) {
              continue;
            }
            
            const neighborKey = `${nx},${ny}`;
            
            // 인접한 차이점이 있고 아직 방문하지 않았으면 큐에 추가
            if (visited.has(neighborKey) && !visited.get(neighborKey)) {
              visited.set(neighborKey, true);
              
              // diffPoints 배열에서 해당 포인트 찾기
              const neighborPoint = diffPoints.find(p => p.x === nx && p.y === ny);
              if (neighborPoint) {
                queue.push(neighborPoint);
              }
            }
          }
        }
      }
      
      // 최소 크기 이상인 차이 영역만 추가
      if (region.points.length >= this.minDiffSize) {
        // 영역의 너비와 높이 계산
        region.width = region.maxX - region.minX + 1;
        region.height = region.maxY - region.minY + 1;
        
        // 영역의 중심점 계산
        region.centerX = Math.floor(region.minX + region.width / 2);
        region.centerY = Math.floor(region.minY + region.height / 2);
        
        // 영역의 평균 차이값 계산
        region.avgDiff = totalDiff / region.points.length;
        
        regions.push(region);
      }
    }

    // 차이점 크기와 평균 차이값을 기준으로 정렬하여 가장 중요한 영역만 반환
    return this._sortAndLimitRegions(regions);
  }

  /**
   * 영역을 중요도에 따라 정렬하고 개수 제한
   * @private
   * @param {Array} regions - 원본 영역 배열
   * @returns {Array} 정렬 및 제한된 영역 배열
   */
  _sortAndLimitRegions(regions) {
    // 영역 크기와 평균 차이값을 기준으로 점수 계산
    regions.forEach(region => {
      // 크기와 차이값을 조합하여 점수 계산
      region.score = (region.points.length * 0.7) + (region.avgDiff * 0.3);
    });
    
    // 점수를 기준으로 내림차순 정렬
    regions.sort((a, b) => b.score - a.score);
    
    // 최대 개수 제한
    return regions.slice(0, this.maxRegionCount);
  }

  /**
   * 특정 좌표가 차이점 영역 내에 있는지 확인
   * @param {number} x - X 좌표
   * @param {number} y - Y 좌표
   * @param {Array} regions - 차이점 영역 배열
   * @param {number} tolerance - 허용 오차 (픽셀 단위, 기본값: 5)
   * @returns {Object|null} 해당 영역 객체 또는 null
   */
  findRegionAtPoint(x, y, regions, tolerance = 5) {
    for (const region of regions) {
      // 지정된 허용 오차를 적용하여 확장된 경계 계산
      const minX = region.minX - tolerance;
      const minY = region.minY - tolerance;
      const maxX = region.maxX + tolerance;
      const maxY = region.maxY + tolerance;
      
      // 좌표가 확장된 경계 내에 있는지 확인
      if (x >= minX && x <= maxX && y >= minY && y <= maxY) {
        return region;
      }
    }
    
    return null;
  }

  /**
   * 설정 업데이트
   * @param {Object} options - 새 설정 옵션
   */
  updateConfig(options = {}) {
    if (options.minDiffSize !== undefined) {
      this.minDiffSize = options.minDiffSize;
    }
    
    if (options.maxRegionCount !== undefined) {
      this.maxRegionCount = options.maxRegionCount;
    }
  }
}
