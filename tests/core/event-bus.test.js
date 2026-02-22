/**
 * 이벤트 버스 테스트
 * 
 * 이벤트 버스 모듈의 기능을 테스트합니다.
 */
import eventBus, { EVENTS } from '../../src/core/event-bus';

describe('이벤트 버스', () => {
  // 각 테스트 후 이벤트 리스너 정리
  afterEach(() => {
    eventBus.clear();
  });

  test('이벤트 발행 및 구독이 정상적으로 작동해야 함', () => {
    // given
    const handler = jest.fn();
    eventBus.on(EVENTS.GAME_START, handler);

    const payload = { timestamp: Date.now() };

    // when
    eventBus.emit(EVENTS.GAME_START, payload);

    // then
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith(payload);
  });

  test('같은 이벤트에 여러 구독자를 등록할 수 있어야 함', () => {
    // given
    const handler1 = jest.fn();
    const handler2 = jest.fn();

    eventBus.on(EVENTS.GAME_PAUSE, handler1);
    eventBus.on(EVENTS.GAME_PAUSE, handler2);

    // when
    eventBus.emit(EVENTS.GAME_PAUSE);

    // then
    expect(handler1).toHaveBeenCalledTimes(1);
    expect(handler2).toHaveBeenCalledTimes(1);
  });

  test('구독 취소가 정상적으로 작동해야 함', () => {
    // given
    const handler = jest.fn();
    eventBus.on(EVENTS.GAME_END, handler);

    // when
    eventBus.off(EVENTS.GAME_END, handler);
    eventBus.emit(EVENTS.GAME_END);

    // then
    expect(handler).not.toHaveBeenCalled();
  });

  test('와일드카드 구독이 모든 이벤트를 캐치해야 함', () => {
    // given
    const handler = jest.fn();
    eventBus.on('*', handler);

    // when
    eventBus.emit(EVENTS.GAME_START);
    eventBus.emit(EVENTS.GAME_PAUSE);
    eventBus.emit(EVENTS.GAME_END);

    // then
    expect(handler).toHaveBeenCalledTimes(3);
  });

  test('존재하지 않는 이벤트 발행 시 오류가 발생하지 않아야 함', () => {
    // given
    const nonExistentEvent = 'non-existent-event';

    // when & then
    expect(() => {
      eventBus.emit(nonExistentEvent);
    }).not.toThrow();
  });

  test('이벤트 상수가 중복 없이 정의되어야 함', () => {
    // given
    const eventValues = Object.values(EVENTS);
    const uniqueEventValues = new Set(eventValues);

    // then
    expect(eventValues.length).toBe(uniqueEventValues.size);
  });
});