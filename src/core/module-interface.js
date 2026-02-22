/**
 * 모듈 인터페이스
 * 
 * 모든 모듈이 구현해야 하는 기본 인터페이스를 정의합니다.
 * 이 인터페이스를 통해 모듈의 라이프사이클과 일관된 API를 보장합니다.
 */

// 모듈 상태 열거형
export const MODULE_STATUS = {
  UNINITIALIZED: 'uninitialized',
  INITIALIZING: 'initializing',
  READY: 'ready',
  ERROR: 'error',
  DESTROYED: 'destroyed',
};

/**
 * 기본 모듈 인터페이스 클래스
 * 모든 모듈은 이 클래스를 확장해야 합니다.
 */
export class BaseModule {
  constructor(name) {
    this.name = name;
    this.status = MODULE_STATUS.UNINITIALIZED;
    this.dependencies = [];
    this.initPromise = null;
  }
  
  /**
   * 모듈이 사용하는 의존성 모듈 목록을 등록합니다.
   * @param {BaseModule[]} deps - 의존성 모듈 배열
   * @returns {BaseModule} 체이닝을 위한 this 반환
   */
  registerDependencies(deps) {
    this.dependencies = deps;
    return this;
  }
  
  /**
   * 모듈과 의존성을 초기화합니다.
   * @returns {Promise<void>} 초기화 완료 Promise
   */
  async init() {
    if (this.status === MODULE_STATUS.READY) {
      return Promise.resolve();
    }
    
    if (this.initPromise) {
      return this.initPromise;
    }
    
    this.status = MODULE_STATUS.INITIALIZING;
    
    this.initPromise = (async () => {
      try {
        // 모든 의존성 모듈 초기화
        if (this.dependencies.length > 0) {
          await Promise.all(this.dependencies.map(dep => dep.init()));
        }
        
        // 모듈 자체 초기화
        await this._initialize();
        
        this.status = MODULE_STATUS.READY;
        console.log(`모듈 '${this.name}' 초기화 완료`);
      } catch (error) {
        this.status = MODULE_STATUS.ERROR;
        console.error(`모듈 '${this.name}' 초기화 중 오류 발생:`, error);
        throw error;
      }
    })();
    
    return this.initPromise;
  }
  
  /**
   * 모듈별 초기화 로직을 구현하는 메서드
   * 각 모듈은 이 메서드를 오버라이드해야 합니다.
   * @returns {Promise<void>} 초기화 완료 Promise
   */
  async _initialize() {
    // 기본 구현은 아무것도 하지 않습니다.
    // 하위 클래스에서 오버라이드해야 합니다.
    return Promise.resolve();
  }
  
  /**
   * 모듈 정리 및 리소스 해제
   * @returns {Promise<void>} 정리 완료 Promise
   */
  async destroy() {
    try {
      // 모듈별 정리 로직
      await this._destroy();
      
      this.status = MODULE_STATUS.DESTROYED;
      console.log(`모듈 '${this.name}' 제거 완료`);
    } catch (error) {
      console.error(`모듈 '${this.name}' 제거 중 오류 발생:`, error);
      throw error;
    }
  }
  
  /**
   * 모듈별 정리 로직을 구현하는 메서드
   * 각 모듈은 필요한 경우 이 메서드를 오버라이드해야 합니다.
   * @returns {Promise<void>} 정리 완료 Promise
   */
  async _destroy() {
    // 기본 구현은 아무것도 하지 않습니다.
    // 하위 클래스에서 필요에 따라 오버라이드하세요.
    return Promise.resolve();
  }
  
  /**
   * 모듈이 초기화되었는지 확인합니다.
   * @returns {boolean} 초기화 완료 여부
   */
  isReady() {
    return this.status === MODULE_STATUS.READY;
  }
  
  /**
   * 모듈 상태를 반환합니다.
   * @returns {string} 모듈 상태
   */
  getStatus() {
    return this.status;
  }
}

/**
 * 모듈 인터페이스 인스턴스를 생성하는 팩토리 함수
 * @param {string} name - 모듈 이름
 * @returns {BaseModule} 모듈 인터페이스 인스턴스
 */
export function createModule(name) {
  return new BaseModule(name);
}

// ModuleInterface를 BaseModule에 대한 별칭으로 추가
export const ModuleInterface = BaseModule;