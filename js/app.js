// TODO: 파일 크기가 18KB를 초과하므로 모듈화 필요
/**
 * 틀린그림찾기 게임 애플리케이션 진입점
 */

// Firebase 설정
const firebaseConfig = {
    apiKey: "AIzaSyDemoKey123456789123456789123456",
    authDomain: "spot-difference-game-demo.firebaseapp.com",
    projectId: "spot-difference-game-demo",
    storageBucket: "spot-difference-game-demo.appspot.com",
    messagingSenderId: "123456789012",
    appId: "1:123456789012:web:abc123def456"
};

// Firebase 호스팅 URL
const FIREBASE_HOSTING_URL = "https://test-1f8e4.web.app";

// Firebase 초기화
try {
    firebase.initializeApp(firebaseConfig);
    console.log("Firebase 초기화 성공");
} catch (error) {
    console.error("Firebase 초기화 오류:", error);
}

// 페이지 로드 시 이벤트 리스너 설정
document.addEventListener('DOMContentLoaded', () => {
    // 게스트 플레이 버튼 이벤트 리스너
    guestPlayButton.addEventListener('click', () => {
        console.log("게스트 플레이 버튼 클릭됨");
        showGamePage();
    });
});

// DOM 요소
const loginPage = document.getElementById('login-page');
const gameContainer = document.getElementById('game-container');
const loginButton = document.getElementById('login-button');
const guestPlayButton = document.getElementById('guest-play-button');
const logoutButton = document.getElementById('logout-button');
const userProfile = document.getElementById('user-profile');
const userPhoto = document.getElementById('user-photo');
const userName = document.getElementById('user-name');

// 이미지 업로드 관련 DOM 요소
const originalUpload = document.getElementById('original-upload');
const modifiedUpload = document.getElementById('modified-upload');
const uploadPlayButton = document.getElementById('upload-play-button');

// 게임 관련 DOM 요소
const originalCanvas = document.getElementById('original-canvas');
const modifiedCanvas = document.getElementById('modified-canvas');
const originalImage = document.getElementById('original-image');
const modifiedImage = document.getElementById('modified-image');
const hintButton = document.getElementById('hint-button');
const restartButton = document.getElementById('restart-button');
const imageSetButton = document.getElementById('image-set-button');
const gameTimer = document.getElementById('game-timer');
const progressFill = document.getElementById('progress-fill');
const progressText = document.getElementById('progress-text');
const differenceCount = document.getElementById('difference-count');
const foundCount = document.getElementById('found-count');
const statusMessage = document.getElementById('status-message');
const loadingOverlay = document.getElementById('loading-overlay');
const gameCompletedMessage = document.getElementById('game-completed-message');
const timeSpent = document.getElementById('time-spent');
const hintsUsed = document.getElementById('hints-used');
const nextGameButton = document.getElementById('next-game-button');

// 이미지 세트 관련 DOM 요소
const imageSetModal = document.getElementById('image-set-modal');
const closeModal = document.getElementById('close-modal');
const imageSetsContainer = document.getElementById('image-sets-container');

// 상태 변수
let currentUser = null;
let currentImageSet = 1;
let currentSetId = 1;
let gameStarted = false;
let hintsRemaining = 3;
let foundDifferences = new Set();
let timerInterval = null;
let elapsedTime = 0;
let differenceAreas = [];
let markersContainers = {
    original: null,
    modified: null
};

// 업로드된 이미지 변수
let uploadedImages = {
    original: null,
    modified: null,
    isUploaded: false
};

/**
 * 로그인 페이지에서 게임 페이지로 전환
 */
function showGamePage() {
    loginPage.style.display = 'none';
    gameContainer.style.display = 'block';
    
    // 게임 시작 준비
    initializeGame();
}

/**
 * 게임 페이지에서 로그인 페이지로 전환
 */
function showLoginPage() {
    loginPage.style.display = 'flex';
    gameContainer.style.display = 'none';
}

/**
 * 게임 초기화
 */
function initializeGame() {
    // 게임 상태 초기화
    resetGameState();
    
    // 현재 세트 ID 설정
    currentSetId = currentImageSet;
    
    // 이미지 세트 로드
    loadImageSet(currentSetId);
    
    // 마커 컨테이너 생성
    createMarkerContainers();
}

/**
 * 게임 상태 초기화
 */
function resetGameState() {
    gameStarted = false;
    hintsRemaining = 3;
    foundDifferences = new Set();
    differenceAreas = [];
    elapsedTime = 0;
    
    // 타이머 초기화
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    
    // UI 초기화
    hintButton.textContent = `힌트 보기 (${hintsRemaining}/3)`;
    progressFill.style.width = '0%';
    progressText.textContent = '0/0';
    differenceCount.textContent = '발견된 차이점: 0개';
    foundCount.textContent = '찾은 차이점: 0개';
    gameTimer.textContent = '00:00';
    statusMessage.textContent = '게임을 시작해보세요!';
    
    // 마커 제거
    removeAllMarkers();
    
    // 완료 메시지 숨기기
    gameCompletedMessage.style.display = 'none';
}

/**
 * 이미지 세트 로드
 * @param {number} setId - 이미지 세트 ID
 */
function loadImageSet(setId) {
    // 현재 세트 ID 저장
    currentSetId = setId;
    
    // 로딩 오버레이 표시
    loadingOverlay.style.display = 'flex';
    
    console.log("이미지 로드 시작:", setId);
    
    // 이미지 로드 이벤트 처리
    let imagesLoaded = 0;
    const onImageLoad = () => {
        imagesLoaded++;
        console.log(`이미지 로드 완료: ${imagesLoaded}/2`);
        if (imagesLoaded === 2) {
            // 두 이미지가 모두 로드됨
            setTimeout(() => {
                // 로딩 오버레이 숨기기
                loadingOverlay.style.display = 'none';
                
                // 차이점 영역 계산
                calculateDifferenceAreas();
                
                // 차이점 개수 업데이트
                updateDifferenceCount();
                
                // 게임 시작
                startGame();
            }, 1000); // 1초 지연
        }
    };
    
    // 이미지 로드 이벤트 리스너 설정
    originalImage.onload = onImageLoad;
    modifiedImage.onload = onImageLoad;
    
    // Firebase 호스팅 시도 (1차)
    const firebaseSrc = {
        original: `${FIREBASE_HOSTING_URL}/images/sets/set${setId}/original.png`,
        modified: `${FIREBASE_HOSTING_URL}/images/sets/set${setId}/modified.png`
    };
    
    // 로컬 경로 (2차 - 백업)
    const localSrc = {
        original: `/images/sets/set${setId}/original.png`,
        modified: `/images/sets/set${setId}/modified.png`
    };
    
    console.log("Firebase URL 시도:", firebaseSrc.original, firebaseSrc.modified);
    
    // 오류 카운트 - 무한 루프 방지
    let errorCount = 0;
    
    // 로드 오류 처리 - 원본 이미지
    originalImage.onerror = () => {
        errorCount++;
        if (errorCount > 2) {
            console.error("모든 이미지 로드 실패, 게임을 시작할 수 없습니다.");
            statusMessage.textContent = "이미지를 불러올 수 없습니다. 나중에 다시 시도해주세요.";
            loadingOverlay.style.display = 'none';
            return;
        }
        
        if (originalImage.src === firebaseSrc.original) {
            console.log("Firebase 이미지 로드 실패, 로컬 이미지 시도 중...");
            originalImage.src = localSrc.original;
        }
    };
    
    // 로드 오류 처리 - 수정 이미지
    modifiedImage.onerror = () => {
        errorCount++;
        if (errorCount > 2) {
            console.error("모든 이미지 로드 실패, 게임을 시작할 수 없습니다.");
            statusMessage.textContent = "이미지를 불러올 수 없습니다. 나중에 다시 시도해주세요.";
            loadingOverlay.style.display = 'none';
            return;
        }
        
        if (modifiedImage.src === firebaseSrc.modified) {
            console.log("Firebase 이미지 로드 실패, 로컬 이미지 시도 중...");
            modifiedImage.src = localSrc.modified;
        }
    };
    
    // 이미지 설정 - 처음에는 Firebase 호스팅 URL 시도
    originalImage.src = firebaseSrc.original;
    modifiedImage.src = firebaseSrc.modified;
}

/**
 * 마커 컨테이너 생성
 */
function createMarkerContainers() {
    console.log("마커 컨테이너 생성");
    
    // 기존 마커 컨테이너 제거
    if (markersContainers.original) {
        markersContainers.original.remove();
    }
    if (markersContainers.modified) {
        markersContainers.modified.remove();
    }
    
    // 마커 컨테이너 생성
    markersContainers.original = document.createElement('div');
    markersContainers.original.className = 'markers-container';
    markersContainers.original.style.position = 'absolute';
    markersContainers.original.style.top = '0';
    markersContainers.original.style.left = '0';
    markersContainers.original.style.width = '100%';
    markersContainers.original.style.height = '100%';
    markersContainers.original.style.pointerEvents = 'none';
    
    markersContainers.modified = markersContainers.original.cloneNode(false);
    
    // 컨테이너 추가
    originalCanvas.parentElement.appendChild(markersContainers.original);
    modifiedCanvas.parentElement.appendChild(markersContainers.modified);
}

/**
 * 모든 마커 제거
 */
function removeAllMarkers() {
    if (markersContainers.original) {
        markersContainers.original.innerHTML = '';
    }
    if (markersContainers.modified) {
        markersContainers.modified.innerHTML = '';
    }
}

/**
 * 차이점 영역 계산
 */
function calculateDifferenceAreas() {
    console.log("차이점 영역 계산");
    
    // 여기서는 간단한 예시로 몇 개의 차이점을 미리 정의
    // 실제로는 이미지 분석을 통해 차이점을 찾아야 함
    differenceAreas = [
        { x: 50, y: 50, radius: 15 },
        { x: 150, y: 100, radius: 15 },
        { x: 200, y: 150, radius: 15 },
        { x: 100, y: 200, radius: 15 },
        { x: 250, y: 250, radius: 15 }
    ];
}

/**
 * 차이점 개수 업데이트
 */
function updateDifferenceCount() {
    const total = differenceAreas.length;
    const found = foundDifferences.size;
    
    differenceCount.textContent = `발견된 차이점: ${total}개`;
    foundCount.textContent = `찾은 차이점: ${found}개`;
    
    // 진행 상태 업데이트
    const percentage = total > 0 ? (found / total) * 100 : 0;
    progressFill.style.width = `${percentage}%`;
    progressText.textContent = `${found}/${total}`;
}

/**
 * 게임 시작
 */
function startGame() {
    if (gameStarted) return;
    
    gameStarted = true;
    statusMessage.textContent = '게임이 시작되었습니다. 차이점을 찾아보세요!';
    
    // 타이머 시작
    startTimer();
}

/**
 * 타이머 시작
 */
function startTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
    }
    
    elapsedTime = 0;
    updateTimerDisplay();
    
    timerInterval = setInterval(() => {
        elapsedTime++;
        updateTimerDisplay();
    }, 1000);
}

/**
 * 타이머 디스플레이 업데이트
 */
function updateTimerDisplay() {
    const minutes = Math.floor(elapsedTime / 60);
    const seconds = elapsedTime % 60;
    
    gameTimer.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}