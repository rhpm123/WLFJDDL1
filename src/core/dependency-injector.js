/**
 * 의존성 주입 모듈
 * 
 * 애플리케이션 전체에서 사용되는 의존성 주입 시스템입니다.
 * 모듈 간 결합도를 낮추고 테스트 용이성을 향상시킵니다.
 */
import { BaseModule } from './module-interface';

class DependencyInjector extends BaseModule {
  constructor() {
    super('dependencyInjector');
    
    // 등록된 서비스/의존성 맵
    this.container = new Map();
    
    // 팩토리 함수 맵
    this.factories = new Map();
    
    // 싱글톤 인스턴스 맵
    this.singletons = new Map();
    
    // 의존성 해결 중 순환 참조 방지를 위한 해결 스택
    this.resolutionStack = [];
  }
  
  /**
   * 모듈 초기화
   * @returns {Promise<void>}
   */
  async _initialize() {
    console.log('의존성 주입 시스템 초기화 중...');
    return Promise.resolve();
  }
  
  /**
   * 서비스나 값을 등록합니다.
   * @param {string} key - 서비스 식별 키
   * @param {any} value - 등록할 값 또는 서비스
   * @returns {DependencyInjector} 체이닝을 위한 this 반환
   */
  register(key, value) {
    this.container.set(key, value);
    return this;
  }
  
  /**
   * 팩토리 함수를 등록합니다.
   * @param {string} key - 서비스 식별 키
   * @param {Function} factory - 서비스 인스턴스를 생성할 팩토리 함수
   * @param {boolean} [isSingleton=false] - 싱글톤 여부
   * @returns {DependencyInjector} 체이닝을 위한 this 반환
   */
  registerFactory(key, factory, isSingleton = false) {
    this.factories.set(key, { factory, isSingleton });
    return this;
  }
  
  /**
   * 등록된 서비스를 가져옵니다.
   * @param {string} key - 서비스 식별 키
   * @returns {any} 등록된 서비스 또는 undefined
   */
  get(key) {
    // 이미 해결 중인 의존성인지 확인 (순환 참조 감지)
    if (this.resolutionStack.includes(key)) {
      const cycle = [...this.resolutionStack, key].join(' -> ');
      throw new Error(`순환 의존성 감지됨: ${cycle}`);
    }
    
    // 직접 등록된 값이 있으면 반환
    if (this.container.has(key)) {
      return this.container.get(key);
    }
    
    // 팩토리가 있는 경우
    if (this.factories.has(key)) {
      const { factory, isSingleton } = this.factories.get(key);
      
      // 싱글톤이고 이미 생성된 인스턴스가 있는 경우
      if (isSingleton && this.singletons.has(key)) {
        return this.singletons.get(key);
      }
      
      // 의존성 해결 스택에 현재 키 추가
      this.resolutionStack.push(key);
      
      try {
        // 팩토리 함수 실행하여 인스턴스 생성
        const instance = factory(this);
        
        // 싱글톤이면 인스턴스 저장
        if (isSingleton) {
          this.singletons.set(key, instance);
        }
        
        // 생성된 인스턴스 반환
        return instance;
      } finally {
        // 의존성 해결 완료 후 스택에서 제거
        this.resolutionStack.pop();
      }
    }
    
    // 등록되지 않은 서비스
    return undefined;
  }
  
  /**
   * 특정 키로 서비스가 등록되어 있는지 확인합니다.
   * @param {string} key - 서비스 식별 키
   * @returns {boolean} 등록 여부
   */
  has(key) {
    return this.container.has(key) || this.factories.has(key);
  }
  
  /**
   * 특정 키의 등록을 제거합니다.
   * @param {string} key - 서비스 식별 키
   * @returns {boolean} 제거 성공 여부
   */
  remove(key) {
    let removed = false;
    
    if (this.container.has(key)) {
      this.container.delete(key);
      removed = true;
    }
    
    if (this.factories.has(key)) {
      this.factories.delete(key);
      removed = true;
    }
    
    if (this.singletons.has(key)) {
      this.singletons.delete(key);
      removed = true;
    }
    
    return removed;
  }
  
  /**
   * 모든 등록된 서비스와 팩토리 키 목록을 반환합니다.
   * @returns {string[]} 등록된 모든 키 배열
   */
  getRegisteredKeys() {
    const keys = new Set([
      ...this.container.keys(),
      ...this.factories.keys()
    ]);
    return Array.from(keys);
  }
  
  /**
   * 싱글톤 서비스 키 목록을 반환합니다.
   * @returns {string[]} 싱글톤 서비스 키 배열
   */
  getSingletonKeys() {
    const keys = [];
    this.factories.forEach((value, key) => {
      if (value.isSingleton) {
        keys.push(key);
      }
    });
    return keys;
  }
  
  /**
   * 생성된 싱글톤 인스턴스 목록을 반환합니다.
   * @returns {string[]} 생성된 싱글톤 인스턴스 키 배열
   */
  getInstantiatedSingletonKeys() {
    return Array.from(this.singletons.keys());
  }
  
  /**
   * 모든 싱글톤 인스턴스를 초기화합니다.
   */
  resetSingletons() {
    this.singletons.clear();
  }
}

// 싱글톤 인스턴스 생성 및 내보내기
const dependencyInjector = new DependencyInjector();
export default dependencyInjector;