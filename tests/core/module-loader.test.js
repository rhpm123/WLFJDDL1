/**
 * 모듈 로더 테스트
 * 
 * 모듈 로더의 기능을 테스트합니다.
 */
import moduleLoader from '../../src/core/module-loader';
import { BaseModule } from '../../src/core/module-interface';

describe('모듈 로더', () => {
  // 각 테스트 후 모듈 로더 초기화
  afterEach(() => {
    moduleLoader.modules.clear();
    moduleLoader.isInitialized = false;
    moduleLoader.initializePromise = null;
    moduleLoader.errors = [];
  });

  test('모듈 등록 및 조회가 정상적으로 작동해야 함', () => {
    // given
    const testModule = new BaseModule('testModule');
    
    // when
    moduleLoader.register('testModule', testModule);
    
    // then
    expect(moduleLoader.hasModule('testModule')).toBe(true);
    expect(moduleLoader.getModule('testModule')).toBe(testModule);
  });

  test('중복 모듈 등록 시 덮어쓰기가 되어야 함', () => {
    // given
    const module1 = new BaseModule('duplicateModule');
    const module2 = new BaseModule('duplicateModule');
    
    // when
    moduleLoader.register('testModule', module1);
    moduleLoader.register('testModule', module2);
    
    // then
    expect(moduleLoader.getModule('testModule')).toBe(module2);
  });

  test('등록된 모든 모듈을 초기화해야 함', async () => {
    // given
    const module1 = new BaseModule('module1');
    const module2 = new BaseModule('module2');
    
    const initSpy1 = jest.spyOn(module1, 'init');
    const initSpy2 = jest.spyOn(module2, 'init');
    
    moduleLoader.register('module1', module1);
    moduleLoader.register('module2', module2);
    
    // when
    await moduleLoader.initialize();
    
    // then
    expect(initSpy1).toHaveBeenCalledTimes(1);
    expect(initSpy2).toHaveBeenCalledTimes(1);
    expect(moduleLoader.isInitialized).toBe(true);
  });

  test('초기화 중 오류가 발생해도 다른 모듈 초기화는 계속 진행되어야 함', async () => {
    // given
    const goodModule = new BaseModule('goodModule');
    
    const badModule = new BaseModule('badModule');
    badModule.init = jest.fn().mockRejectedValue(new Error('초기화 오류'));
    
    moduleLoader.register('goodModule', goodModule);
    moduleLoader.register('badModule', badModule);
    
    // when
    await moduleLoader.initialize();
    
    // then
    expect(moduleLoader.isInitialized).toBe(true);
    expect(moduleLoader.errors.length).toBe(1);
    expect(moduleLoader.errors[0].name).toBe('badModule');
    expect(moduleLoader.isModuleReady('goodModule')).toBe(true);
    expect(moduleLoader.isModuleReady('badModule')).toBe(false);
  });

  test('모듈이 등록되지 않은 경우 null을 반환해야 함', () => {
    // when & then
    expect(moduleLoader.getModule('nonExistentModule')).toBeNull();
  });

  test('모듈 상태 조회가 정상적으로 작동해야 함', () => {
    // given
    const readyModule = new BaseModule('readyModule');
    const uninitModule = new BaseModule('uninitModule');
    
    readyModule.status = 'ready';
    
    moduleLoader.register('readyModule', readyModule);
    moduleLoader.register('uninitModule', uninitModule);
    
    // when & then
    expect(moduleLoader.isModuleReady('readyModule')).toBe(true);
    expect(moduleLoader.isModuleReady('uninitModule')).toBe(false);
  });

  test('모듈 이름 목록이 정확하게 반환되어야 함', () => {
    // given
    moduleLoader.register('module1', new BaseModule('module1'));
    moduleLoader.register('module2', new BaseModule('module2'));
    moduleLoader.register('module3', new BaseModule('module3'));
    
    // when
    const moduleNames = moduleLoader.getModuleNames();
    
    // then
    expect(moduleNames).toHaveLength(3);
    expect(moduleNames).toContain('module1');
    expect(moduleNames).toContain('module2');
    expect(moduleNames).toContain('module3');
  });
});