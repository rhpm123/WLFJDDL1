/**
 * 파일 크기 모니터링 모듈
 * 
 * 파일 크기를 모니터링하고 18KB 제한을 초과하는 파일을 감지합니다.
 * 프로젝트 품질 관리에 활용되며, 필요시 모듈화 분리 제안을 제공합니다.
 */
import { BaseModule } from '../core/module-interface';
import eventBus from '../core/event-bus';

// 파일 크기 제한 상수 (바이트 단위)
export const FILE_SIZE_LIMIT = 18 * 1024; // 18KB

// 파일 크기 상태 열거형
export const FILE_SIZE_STATUS = {
  OK: 'ok',                 // 제한 이내
  WARNING: 'warning',       // 제한의 80% 이상
  EXCEEDS_LIMIT: 'exceeds', // 제한 초과
};

/**
 * 파일 크기 모니터 모듈 클래스
 */
class FileSizeMonitor extends BaseModule {
  constructor() {
    super('fileSizeMonitor');
    
    // 모니터링 대상 파일 맵
    this.files = new Map();
    
    // 파일 유형별 권장 분리 전략
    this.moduleStrategies = {
      js: {
        patterns: [
          { pattern: /api\.js$/, newModule: 'api-service.js', description: 'API 관련 기능 분리' },
          { pattern: /ui\.js$/, newModule: 'ui-components.js', description: 'UI 컴포넌트 기능 분리' },
          { pattern: /game\.js$/, newModule: 'game-logic.js', description: '게임 로직 기능 분리' },
          { pattern: /auth\.js$/, newModule: 'auth-service.js', description: '인증 관련 기능 분리' },
          { pattern: /storage\.js$/, newModule: 'storage-service.js', description: '스토리지 관련 기능 분리' },
          { pattern: /utils\.js$/, newModule: 'specialized-utils.js', description: '특수 유틸리티 기능 분리' },
        ],
        defaultStrategy: '기능별로 논리적 모듈로 분리하세요. 각 함수의 목적과 의존성을 고려하세요.'
      },
      css: {
        patterns: [
          { pattern: /components\.css$/, newModule: 'specific-components.css', description: '특정 컴포넌트 스타일 분리' },
          { pattern: /layout\.css$/, newModule: 'specific-layouts.css', description: '특정 레이아웃 스타일 분리' },
          { pattern: /animations\.css$/, newModule: 'specific-animations.css', description: '특정 애니메이션 분리' },
        ],
        defaultStrategy: '관련 컴포넌트나 기능별로 CSS를 분리하세요. 각 요소의 스타일을 독립적으로 관리하세요.'
      },
      html: {
        patterns: [
          { pattern: /index\.html$/, newModule: 'components/*.html', description: '컴포넌트별 HTML 분리' },
        ],
        defaultStrategy: '페이지를 작은 컴포넌트로 분리하고 동적으로 로드하세요.'
      }
    };
  }
  
  /**
   * 모듈 초기화
   * @returns {Promise<void>}
   */
  async _initialize() {
    console.log('파일 크기 모니터 초기화 중...');
    // 초기화 작업이 없으므로 바로 완료
    return Promise.resolve();
  }
  
  /**
   * 파일을 모니터링 대상에 추가합니다.
   * @param {string} filePath - 파일 경로
   * @param {number} size - 파일 크기(바이트)
   * @returns {Object} 파일 크기 상태 정보
   */
  addFile(filePath, size) {
    const status = this._getStatusForSize(size);
    const fileInfo = { path: filePath, size, status };
    
    this.files.set(filePath, fileInfo);
    
    // 제한 초과 시 콘솔 경고
    if (status === FILE_SIZE_STATUS.EXCEEDS_LIMIT) {
      console.warn(`파일 크기 제한 초과: ${filePath} (${this._formatSize(size)})`);
    } else if (status === FILE_SIZE_STATUS.WARNING) {
      console.warn(`파일 크기 경고: ${filePath} (${this._formatSize(size)})`);
    }
    
    return fileInfo;
  }
  
  /**
   * 특정 파일의 상태를 업데이트합니다.
   * @param {string} filePath - 파일 경로
   * @param {number} newSize - 새 파일 크기(바이트)
   * @returns {Object|null} 업데이트된 파일 정보 또는 파일이 없는 경우 null
   */
  updateFile(filePath, newSize) {
    if (!this.files.has(filePath)) {
      return null;
    }
    
    const fileInfo = this.files.get(filePath);
    const oldStatus = fileInfo.status;
    const newStatus = this._getStatusForSize(newSize);
    
    // 상태가 OK에서 경고나 초과로 변경되면 콘솔 경고
    if (oldStatus === FILE_SIZE_STATUS.OK && 
        (newStatus === FILE_SIZE_STATUS.WARNING || newStatus === FILE_SIZE_STATUS.EXCEEDS_LIMIT)) {
      console.warn(`파일 ${filePath}의 크기가 증가하여 ${newStatus} 상태가 되었습니다. (${this._formatSize(newSize)})`);
    }
    
    // 상태가 초과로 변경되면 모듈화 제안
    if (oldStatus !== FILE_SIZE_STATUS.EXCEEDS_LIMIT && newStatus === FILE_SIZE_STATUS.EXCEEDS_LIMIT) {
      const suggestion = this.getSplitSuggestion(filePath);
      console.warn(`파일 크기 제한 초과: ${filePath}. 제안: ${suggestion.description}`);
    }
    
    // 파일 정보 업데이트
    fileInfo.size = newSize;
    fileInfo.status = newStatus;
    this.files.set(filePath, fileInfo);
    
    return fileInfo;
  }
  
  /**
   * 모니터링 대상에서 파일을 제거합니다.
   * @param {string} filePath - 파일 경로
   * @returns {boolean} 제거 성공 여부
   */
  removeFile(filePath) {
    return this.files.delete(filePath);
  }
  
  /**
   * 등록된 모든 파일의 상태를 확인합니다.
   * @returns {Object} 상태별 파일 목록
   */
  checkAllFiles() {
    const result = {
      ok: [],
      warning: [],
      exceeds: [],
    };
    
    this.files.forEach(fileInfo => {
      if (fileInfo.status === FILE_SIZE_STATUS.OK) {
        result.ok.push(fileInfo);
      } else if (fileInfo.status === FILE_SIZE_STATUS.WARNING) {
        result.warning.push(fileInfo);
      } else if (fileInfo.status === FILE_SIZE_STATUS.EXCEEDS_LIMIT) {
        result.exceeds.push(fileInfo);
      }
    });
    
    return result;
  }
  
  /**
   * 특정 파일에 대한 분리 제안을 제공합니다.
   * @param {string} filePath - 파일 경로
   * @returns {Object} 분리 제안 정보
   */
  getSplitSuggestion(filePath) {
    // 파일 확장자 추출
    const fileExt = filePath.split('.').pop().toLowerCase();
    const strategies = this.moduleStrategies[fileExt] || { 
      patterns: [], 
      defaultStrategy: '파일을 더 작은 논리적 단위로 분리하세요.' 
    };
    
    // 특정 패턴과 일치하는지 확인
    for (const { pattern, newModule, description } of strategies.patterns) {
      if (pattern.test(filePath)) {
        return {
          originalFile: filePath,
          suggestedModule: newModule,
          description
        };
      }
    }
    
    // 기본 전략 반환
    return {
      originalFile: filePath,
      suggestedModule: `${filePath.replace(/\.[^.]+$/, '.module1$&')}, ${filePath.replace(/\.[^.]+$/, '.module2$&')}`,
      description: strategies.defaultStrategy
    };
  }
  
  /**
   * 파일 크기에 따른 상태를 결정합니다.
   * @param {number} size - 파일 크기(바이트)
   * @returns {string} 파일 크기 상태
   * @private
   */
  _getStatusForSize(size) {
    if (size > FILE_SIZE_LIMIT) {
      return FILE_SIZE_STATUS.EXCEEDS_LIMIT;
    } else if (size > FILE_SIZE_LIMIT * 0.8) {
      return FILE_SIZE_STATUS.WARNING;
    }
    return FILE_SIZE_STATUS.OK;
  }
  
  /**
   * 바이트 크기를 사람이 읽기 쉬운 형식으로 변환합니다.
   * @param {number} bytes - 바이트 크기
   * @returns {string} 포맷팅된 크기 문자열
   * @private
   */
  _formatSize(bytes) {
    if (bytes < 1024) {
      return `${bytes}B`;
    } else if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(2)}KB`;
    } else {
      return `${(bytes / (1024 * 1024)).toFixed(2)}MB`;
    }
  }
}

// 싱글톤 인스턴스 생성 및 내보내기
const fileSizeMonitor = new FileSizeMonitor();
export default fileSizeMonitor;