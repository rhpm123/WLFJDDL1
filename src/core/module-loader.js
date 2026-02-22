/**
 * 모듈 로더
 * 
 * 애플리케이션 모듈의 등록, 초기화, 접근을 관리하는 중앙 시스템입니다.
 * 모듈 간 의존성을 관리하고 적절한 순서로 초기화합니다.
 */
import { BaseModule, MODULE_STATUS } from './module-interface';
import eventBus, { EVENTS } from './event-bus';

class ModuleLoader {
  constructor() {
    // 등록된 모듈을 저장하는 맵
    this.modules = new Map();
    
    // 모듈 초기화 상태
    this.isInitialized = false;
    this.initializePromise = null;
    
    // 초기화 시도 중 발생한 오류
    this.errors = [];
  }
  
  /**
   * 모듈을 등록합니다.
   * @param {string} name - 모듈 이름 (고유 식별자)
   * @param {BaseModule} module - 등록할 모듈 인스턴스
   * @returns {ModuleLoader} 체이닝을 위한 this 반환
   */
  register(name, module) {
    if (!(module instanceof BaseModule)) {
      throw new Error(`'${name}'은(는) 유효한 모듈이 아닙니다. BaseModule을 상속해야 합니다.`);
    }
    
    if (this.modules.has(name)) {
      console.warn(`모듈 '${name}'이(가) 이미 등록되어 있습니다. 기존 모듈을 덮어씁니다.`);
    }
    
    this.modules.set(name, module);
    console.log(`모듈 '${name}' 등록됨`);
    return this;
  }
  
  /**
   * 등록된 모든 모듈을 초기화합니다.
   * @returns {Promise<void>} 모든 모듈 초기화 완료 Promise
   */
  async initialize() {
    if (this.isInitialized) {
      return Promise.resolve();
    }
    
    if (this.initializePromise) {
      return this.initializePromise;
    }
    
    this.errors = [];
    
    this.initializePromise = (async () => {
      try {
        console.log('모듈 초기화 시작...');
        eventBus.emit(EVENTS.UI_UPDATE, { message: '모듈 초기화 중...' });
        
        // 모든 모듈 초기화
        const initPromises = Array.from(this.modules.entries()).map(
          async ([name, module]) => {
            try {
              await module.init();
              return { name, success: true };
            } catch (error) {
              this.errors.push({ name, error });
              return { name, success: false, error };
            }
          }
        );
        
        const results = await Promise.all(initPromises);
        
        // 초기화 결과 로깅
        const succeeded = results.filter(r => r.success).map(r => r.name);
        const failed = results.filter(r => !r.success).map(r => r.name);
        
        console.log(`모듈 초기화 완료. 성공: ${succeeded.length}, 실패: ${failed.length}`);
        
        if (failed.length > 0) {
          console.error('초기화 실패 모듈:', failed);
          eventBus.emit(EVENTS.UI_UPDATE, { 
            message: `일부 모듈 초기화 실패: ${failed.join(', ')}` 
          });
        } else {
          console.log('모든 모듈이 성공적으로 초기화되었습니다.');
          eventBus.emit(EVENTS.UI_UPDATE, { message: '모듈 초기화 완료' });
        }
        
        this.isInitialized = true;
      } catch (error) {
        console.error('모듈 초기화 중 치명적 오류 발생:', error);
        eventBus.emit(EVENTS.UI_UPDATE, { message: '모듈 초기화 실패' });
        throw error;
      }
    })();
    
    return this.initializePromise;
  }
  
  /**
   * 특정 모듈을 가져옵니다.
   * @param {string} name - 모듈 이름
   * @returns {BaseModule|null} 모듈 또는 없을 경우 null
   */
  getModule(name) {
    return this.modules.get(name) || null;
  }
  
  /**
   * 특정 모듈의 존재 여부를 확인합니다.
   * @param {string} name - 모듈 이름
   * @returns {boolean} 모듈 존재 여부
   */
  hasModule(name) {
    return this.modules.has(name);
  }
  
  /**
   * 특정 모듈이 초기화되었는지 확인합니다.
   * @param {string} name - 모듈 이름
   * @returns {boolean} 초기화 여부
   */
  isModuleReady(name) {
    const module = this.getModule(name);
    return module ? module.isReady() : false;
  }
  
  /**
   * 모든 모듈의 상태를 반환합니다.
   * @returns {Object} 모듈 이름을 키로, 상태를 값으로 하는 객체
   */
  getAllModuleStatuses() {
    const statuses = {};
    this.modules.forEach((module, name) => {
      statuses[name] = module.getStatus();
    });
    return statuses;
  }
  
  /**
   * 등록된 모든 모듈의 이름 목록을 반환합니다.
   * @returns {string[]} 모듈 이름 배열
   */
  getModuleNames() {
    return Array.from(this.modules.keys());
  }
  
  /**
   * 초기화 실패한 모듈의 오류 목록을 반환합니다.
   * @returns {Array<{name: string, error: Error}>} 오류 목록
   */
  getInitializationErrors() {
    return [...this.errors];
  }
  
  /**
   * 특정 상태의 모듈 목록을 반환합니다.
   * @param {string} status - 모듈 상태 (MODULE_STATUS 값 중 하나)
   * @returns {string[]} 해당 상태의 모듈 이름 배열
   */
  getModulesByStatus(status) {
    const modules = [];
    this.modules.forEach((module, name) => {
      if (module.getStatus() === status) {
        modules.push(name);
      }
    });
    return modules;
  }
}

// 싱글톤 인스턴스 생성 및 내보내기
const moduleLoader = new ModuleLoader();
export default moduleLoader;