/**
 * 서비스 큐 모듈
 * 
 * 애플리케이션의 비동기 작업과 작업 순서를 관리하는 큐 시스템입니다.
 * 이벤트 기반 아키텍처와 함께 작동하여 복잡한 워크플로우를 처리합니다.
 */
import { BaseModule } from './module-interface';
import eventBus, { EVENTS } from './event-bus';

// 작업 우선순위 상수
export const PRIORITY = {
  HIGH: 10,
  NORMAL: 5,
  LOW: 1,
};

// 작업 상태 상수
export const TASK_STATUS = {
  PENDING: 'pending',
  RUNNING: 'running',
  COMPLETED: 'completed',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
};

class ServiceQueue extends BaseModule {
  constructor() {
    super('serviceQueue');
    
    // 작업 큐
    this.queue = [];
    
    // 현재 실행 중인 작업 수
    this.runningTasks = 0;
    
    // 최대 동시 실행 작업 수
    this.maxConcurrent = 3;
    
    // 큐 처리 상태
    this.isProcessing = false;
    
    // 작업 ID 카운터
    this.taskIdCounter = 0;
    
    // 완료된 작업 기록 (최근 10개)
    this.completedTasks = [];
    
    // 실패한 작업 기록 (최근 10개)
    this.failedTasks = [];
  }
  
  /**
   * 모듈 초기화
   * @returns {Promise<void>}
   */
  async _initialize() {
    console.log('서비스 큐 초기화 중...');
    
    // 이벤트 리스너 등록
    this._registerEventListeners();
    
    return Promise.resolve();
  }
  
  /**
   * 이벤트 리스너 등록
   * @private
   */
  _registerEventListeners() {
    // 게임 재설정 시 큐 초기화
    eventBus.on(EVENTS.GAME_RESET, () => {
      this.clearQueue();
    });
  }
  
  /**
   * 작업을 큐에 추가합니다.
   * @param {string} name - 작업 이름
   * @param {Function} taskFn - 작업 실행 함수 (Promise 반환)
   * @param {Object} [options={}] - 작업 옵션
   * @param {number} [options.priority=PRIORITY.NORMAL] - 작업 우선순위
   * @param {boolean} [options.unique=false] - 중복 작업 방지 여부
   * @param {string} [options.uniqueKey] - 중복 판단을 위한 고유 키
   * @param {number} [options.timeout] - 작업 타임아웃(ms)
   * @returns {string} 작업 ID
   */
  enqueue(name, taskFn, options = {}) {
    const {
      priority = PRIORITY.NORMAL,
      unique = false,
      uniqueKey = name,
      timeout = 0,
    } = options;
    
    // 중복 작업 방지 옵션이 활성화된 경우
    if (unique) {
      // 이미 큐에 있거나 실행 중인 동일 작업이 있는지 확인
      const existingTask = this.queue.find(task => 
        task.uniqueKey === uniqueKey && 
        [TASK_STATUS.PENDING, TASK_STATUS.RUNNING].includes(task.status)
      );
      
      if (existingTask) {
        console.log(`중복 작업 무시됨: ${name} (uniqueKey: ${uniqueKey})`);
        return existingTask.id;
      }
    }
    
    // 새 작업 ID 생성
    const id = `task_${++this.taskIdCounter}`;
    
    // 작업 객체 생성
    const task = {
      id,
      name,
      taskFn,
      priority,
      unique,
      uniqueKey,
      timeout,
      status: TASK_STATUS.PENDING,
      createdAt: Date.now(),
      startedAt: null,
      completedAt: null,
      error: null,
      timeoutId: null,
      result: null,
    };
    
    // 큐에 작업 추가
    this.queue.push(task);
    
    // 우선순위 기준으로 큐 재정렬
    this._sortQueue();
    
    console.log(`작업이 큐에 추가됨: ${name} (ID: ${id}, 우선순위: ${priority})`);
    
    // 큐가 처리 중이 아니면 처리 시작
    if (!this.isProcessing) {
      this._processQueue();
    }
    
    return id;
  }
  
  /**
   * 지정된 ID의 작업을 취소합니다.
   * @param {string} taskId - 취소할 작업 ID
   * @returns {boolean} 취소 성공 여부
   */
  cancelTask(taskId) {
    const taskIndex = this.queue.findIndex(task => task.id === taskId);
    
    if (taskIndex === -1) {
      return false;
    }
    
    const task = this.queue[taskIndex];
    
    // 이미 실행 중인 작업은 취소 불가
    if (task.status === TASK_STATUS.RUNNING) {
      return false;
    }
    
    // 작업 상태 업데이트
    task.status = TASK_STATUS.CANCELLED;
    task.completedAt = Date.now();
    
    // 큐에서 제거
    this.queue.splice(taskIndex, 1);
    
    console.log(`작업이 취소됨: ${task.name} (ID: ${taskId})`);
    return true;
  }
  
  /**
   * 특정 고유 키를 가진 작업을 모두 취소합니다.
   * @param {string} uniqueKey - 고유 키
   * @returns {number} 취소된 작업 수
   */
  cancelTasksByKey(uniqueKey) {
    let cancelCount = 0;
    
    // 취소할 작업 ID 목록 생성
    const tasksToCancel = this.queue
      .filter(task => task.uniqueKey === uniqueKey && task.status === TASK_STATUS.PENDING)
      .map(task => task.id);
    
    // 각 작업 취소
    tasksToCancel.forEach(taskId => {
      if (this.cancelTask(taskId)) {
        cancelCount++;
      }
    });
    
    return cancelCount;
  }
  
  /**
   * 모든 대기 중인 작업을 취소합니다.
   * @returns {number} 취소된 작업 수
   */
  clearQueue() {
    const pendingTasks = this.queue.filter(task => task.status === TASK_STATUS.PENDING);
    
    // 모든 대기 작업 상태 업데이트
    pendingTasks.forEach(task => {
      task.status = TASK_STATUS.CANCELLED;
      task.completedAt = Date.now();
    });
    
    // 대기 작업 제거
    this.queue = this.queue.filter(task => task.status !== TASK_STATUS.CANCELLED);
    
    console.log(`큐가 초기화됨: ${pendingTasks.length}개 작업 취소됨`);
    return pendingTasks.length;
  }
  
  /**
   * 작업 상태를 조회합니다.
   * @param {string} taskId - 작업 ID
   * @returns {Object|null} 작업 상태 또는 찾을 수 없는 경우 null
   */
  getTaskStatus(taskId) {
    // 현재 큐에서 작업 찾기
    const task = this.queue.find(task => task.id === taskId);
    
    if (task) {
      return {
        id: task.id,
        name: task.name,
        status: task.status,
        createdAt: task.createdAt,
        startedAt: task.startedAt,
        completedAt: task.completedAt,
        error: task.error ? task.error.message : null,
      };
    }
    
    // 완료된 작업에서 찾기
    const completedTask = this.completedTasks.find(task => task.id === taskId);
    if (completedTask) {
      return {
        id: completedTask.id,
        name: completedTask.name,
        status: TASK_STATUS.COMPLETED,
        createdAt: completedTask.createdAt,
        startedAt: completedTask.startedAt,
        completedAt: completedTask.completedAt,
        result: completedTask.result,
      };
    }
    
    // 실패한 작업에서 찾기
    const failedTask = this.failedTasks.find(task => task.id === taskId);
    if (failedTask) {
      return {
        id: failedTask.id,
        name: failedTask.name,
        status: TASK_STATUS.FAILED,
        createdAt: failedTask.createdAt,
        startedAt: failedTask.startedAt,
        completedAt: failedTask.completedAt,
        error: failedTask.error ? failedTask.error.message : null,
      };
    }
    
    return null;
  }
  
  /**
   * 큐 요약 정보를 반환합니다.
   * @returns {Object} 큐 요약 정보
   */
  getQueueSummary() {
    const pendingCount = this.queue.filter(task => task.status === TASK_STATUS.PENDING).length;
    const runningCount = this.runningTasks;
    
    return {
      pending: pendingCount,
      running: runningCount,
      total: pendingCount + runningCount,
      completed: this.completedTasks.length,
      failed: this.failedTasks.length,
    };
  }
  
  /**
   * 현재 큐의 대기 중인 작업 목록을 반환합니다.
   * @returns {Array} 대기 중인 작업 목록
   */
  getPendingTasks() {
    return this.queue
      .filter(task => task.status === TASK_STATUS.PENDING)
      .map(task => ({
        id: task.id,
        name: task.name,
        priority: task.priority,
        createdAt: task.createdAt,
      }));
  }
  
  /**
   * 동시에 실행 가능한 최대 작업 수를 설정합니다.
   * @param {number} limit - 최대 동시 실행 작업 수
   */
  setConcurrencyLimit(limit) {
    if (typeof limit === 'number' && limit > 0) {
      this.maxConcurrent = limit;
      console.log(`동시 실행 작업 제한이 ${limit}로 설정됨`);
    }
  }
  
  /**
   * 우선순위에 따라 큐를 정렬합니다.
   * @private
   */
  _sortQueue() {
    this.queue.sort((a, b) => {
      // 먼저 상태별로 정렬 (실행 중 > 대기 중 > 완료/취소)
      if (a.status !== b.status) {
        if (a.status === TASK_STATUS.RUNNING) return -1;
        if (b.status === TASK_STATUS.RUNNING) return 1;
        if (a.status === TASK_STATUS.PENDING) return -1;
        if (b.status === TASK_STATUS.PENDING) return 1;
      }
      
      // 둘 다 대기 중인 경우 우선순위로 정렬
      if (a.status === TASK_STATUS.PENDING && b.status === TASK_STATUS.PENDING) {
        if (a.priority !== b.priority) {
          return b.priority - a.priority; // 높은 우선순위가 앞으로
        }
        return a.createdAt - b.createdAt; // 생성 시간순
      }
      
      return 0;
    });
  }
  
  /**
   * 큐 처리를 시작합니다.
   * @private
   */
  _processQueue() {
    if (this.isProcessing) {
      return;
    }
    
    this.isProcessing = true;
    
    const processNext = () => {
      // 실행 가능한 작업이 있는지 확인
      const canRunMore = this.runningTasks < this.maxConcurrent;
      const hasPendingTasks = this.queue.some(task => task.status === TASK_STATUS.PENDING);
      
      if (canRunMore && hasPendingTasks) {
        // 다음 작업 찾기
        const nextTaskIndex = this.queue.findIndex(task => task.status === TASK_STATUS.PENDING);
        const nextTask = this.queue[nextTaskIndex];
        
        // 작업 실행
        this._executeTask(nextTask).finally(() => {
          // 다음 작업 처리
          processNext();
        });
      } else if (this.runningTasks === 0) {
        // 모든 작업이 완료됨
        this.isProcessing = false;
      }
    };
    
    // 큐 처리 시작
    processNext();
  }
  
  /**
   * 작업을 실행합니다.
   * @param {Object} task - 실행할 작업
   * @returns {Promise<void>}
   * @private
   */
  async _executeTask(task) {
    // 이미 실행 중이거나 완료된 작업은 무시
    if (task.status !== TASK_STATUS.PENDING) {
      return;
    }
    
    // 작업 상태 업데이트
    task.status = TASK_STATUS.RUNNING;
    task.startedAt = Date.now();
    this.runningTasks++;
    
    console.log(`작업 실행 중: ${task.name} (ID: ${task.id})`);
    
    // 타임아웃 설정
    if (task.timeout > 0) {
      task.timeoutId = setTimeout(() => {
        // 작업이 아직 실행 중인 경우에만 타임아웃 처리
        if (task.status === TASK_STATUS.RUNNING) {
          const timeoutError = new Error(`작업 시간 초과: ${task.timeout}ms`);
          this._handleTaskFailure(task, timeoutError);
        }
      }, task.timeout);
    }
    
    try {
      // 작업 함수 실행
      const result = await Promise.resolve(task.taskFn());
      
      // 작업 성공 처리
      this._handleTaskSuccess(task, result);
    } catch (error) {
      // 작업 실패 처리
      this._handleTaskFailure(task, error);
    } finally {
      // 타임아웃 해제
      if (task.timeoutId) {
        clearTimeout(task.timeoutId);
        task.timeoutId = null;
      }
      
      // 실행 중 작업 수 감소
      this.runningTasks--;
    }
  }
  
  /**
   * 작업 성공 처리
   * @param {Object} task - 성공한 작업
   * @param {any} result - 작업 결과
   * @private
   */
  _handleTaskSuccess(task, result) {
    // 작업 상태 업데이트
    task.status = TASK_STATUS.COMPLETED;
    task.completedAt = Date.now();
    task.result = result;
    
    console.log(`작업 완료: ${task.name} (ID: ${task.id}, 소요시간: ${task.completedAt - task.startedAt}ms)`);
    
    // 작업 기록 추가
    this.completedTasks.unshift({
      id: task.id,
      name: task.name,
      createdAt: task.createdAt,
      startedAt: task.startedAt,
      completedAt: task.completedAt,
      result,
    });
    
    // 최대 10개만 유지
    if (this.completedTasks.length > 10) {
      this.completedTasks.pop();
    }
    
    // 큐에서 제거
    const taskIndex = this.queue.findIndex(t => t.id === task.id);
    if (taskIndex !== -1) {
      this.queue.splice(taskIndex, 1);
    }
  }
  
  /**
   * 작업 실패 처리
   * @param {Object} task - 실패한 작업
   * @param {Error} error - 오류 객체
   * @private
   */
  _handleTaskFailure(task, error) {
    // 작업 상태 업데이트
    task.status = TASK_STATUS.FAILED;
    task.completedAt = Date.now();
    task.error = error;
    
    console.error(`작업 실패: ${task.name} (ID: ${task.id})`, error);
    
    // 작업 기록 추가
    this.failedTasks.unshift({
      id: task.id,
      name: task.name,
      createdAt: task.createdAt,
      startedAt: task.startedAt,
      completedAt: task.completedAt,
      error,
    });
    
    // 최대 10개만 유지
    if (this.failedTasks.length > 10) {
      this.failedTasks.pop();
    }
    
    // 큐에서 제거
    const taskIndex = this.queue.findIndex(t => t.id === task.id);
    if (taskIndex !== -1) {
      this.queue.splice(taskIndex, 1);
    }
  }
  
  /**
   * 모듈 정리
   * @returns {Promise<void>}
   */
  async _destroy() {
    // 모든 작업 취소
    this.clearQueue();
    
    // 이벤트 리스너 제거
    eventBus.off('*');
    
    return Promise.resolve();
  }
}

// 싱글톤 인스턴스 생성 및 내보내기
const serviceQueue = new ServiceQueue();
export default serviceQueue;