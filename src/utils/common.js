/**
 * 공통 유틸리티 함수 모듈
 * 
 * 여러 모듈에서 재사용 가능한 유틸리티 함수들을 제공합니다.
 */

/**
 * 함수 호출 제한(디바운스) 유틸리티 
 * @param {Function} func - 디바운스할 함수
 * @param {number} wait - 대기 시간(ms)
 * @returns {Function} 디바운스된 함수
 */
export function debounce(func, wait) {
  let timeout;
  
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

/**
 * 함수 호출 빈도 제한(쓰로틀) 유틸리티
 * @param {Function} func - 쓰로틀할 함수 
 * @param {number} limit - 호출 간 최소 시간(ms)
 * @returns {Function} 쓰로틀된 함수
 */
export function throttle(func, limit) {
  let inThrottle;
  
  return function executedFunction(...args) {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => {
        inThrottle = false;
      }, limit);
    }
  };
}

/**
 * DOM 요소를 안전하게 가져오는 유틸리티
 * @param {string} selector - CSS 선택자
 * @param {Element} [parent=document] - 부모 요소(기본값: document)
 * @returns {Element|null} 찾은 요소 또는 null
 */
export function safeGetElement(selector, parent = document) {
  try {
    return parent.querySelector(selector);
  } catch (error) {
    console.error(`Error getting element with selector ${selector}:`, error);
    return null;
  }
}

/**
 * 두 점 사이의 거리를 계산합니다.
 * @param {number} x1 - 첫 번째 점의 X 좌표
 * @param {number} y1 - 첫 번째 점의 Y 좌표
 * @param {number} x2 - 두 번째 점의 X 좌표
 * @param {number} y2 - 두 번째 점의 Y 좌표
 * @returns {number} 두 점 사이의 거리
 */
export function calculateDistance(x1, y1, x2, y2) {
  return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
}

/**
 * 배열을 무작위로 섞습니다 (Fisher-Yates 알고리즘).
 * @param {Array} array - 섞을 배열
 * @returns {Array} 섞인 배열
 */
export function shuffleArray(array) {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * 숫자를 지정된 자릿수의 문자열로 포맷팅합니다.
 * @param {number} num - 포맷팅할 숫자
 * @param {number} [digits=2] - 원하는 자릿수
 * @returns {string} 포맷팅된 문자열
 */
export function formatNumber(num, digits = 2) {
  return num.toString().padStart(digits, '0');
}

/**
 * 시간(초)을 mm:ss 형식의 문자열로 변환합니다.
 * @param {number} seconds - 변환할 시간(초)
 * @returns {string} 포맷팅된 시간 문자열
 */
export function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${formatNumber(mins)}:${formatNumber(secs)}`;
}

/**
 * RGBA 형식의 색상을 생성합니다.
 * @param {number} r - 빨간색 (0-255)
 * @param {number} g - 녹색 (0-255)
 * @param {number} b - 파란색 (0-255)
 * @param {number} [a=1] - 알파값 (0-1)
 * @returns {string} RGBA 색상 문자열
 */
export function rgba(r, g, b, a = 1) {
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/**
 * DOM 요소를 안전하게 생성하는 유틸리티
 * @param {string} tagName - 생성할 요소의 태그 이름
 * @param {Object} [options={}] - 요소의 속성과 이벤트 옵션
 * @param {string} [options.className] - 요소의 클래스명
 * @param {string} [options.id] - 요소의 ID
 * @param {string} [options.textContent] - 요소의 텍스트 내용
 * @param {Object} [options.attributes] - 요소에 설정할 속성들
 * @param {Function} [options.onclick] - 클릭 이벤트 핸들러
 * @param {string} [options.innerHTML] - 요소의 HTML 내용
 * @returns {HTMLElement} 생성된 요소
 */
export function createSafeElement(tagName, options = {}) {
  try {
    const element = document.createElement(tagName);
    
    if (options.className) {
      element.className = options.className;
    }
    
    if (options.id) {
      element.id = options.id;
    }
    
    if (options.textContent) {
      element.textContent = options.textContent;
    }
    
    if (options.innerHTML) {
      element.innerHTML = options.innerHTML;
    }
    
    if (options.attributes) {
      Object.entries(options.attributes).forEach(([key, value]) => {
        element.setAttribute(key, value);
      });
    }
    
    if (options.onclick) {
      element.addEventListener('click', options.onclick);
    }
    
    return element;
  } catch (error) {
    console.error(`Error creating ${tagName} element:`, error);
    return document.createElement('div'); // 기본 요소 반환
  }
}