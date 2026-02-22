/**
 * firebaseUploader.js
 * 
 * Firebase Storage 기반 이미지 업로드 UI 컴포넌트
 * 드래그 앤 드롭 방식의 이미지 업로드 및 Firebase Storage 연동 기능 제공
 */

import firebaseStorageUtils from './firebaseStorageUtils.js';

// 드래그 앤 드롭 영역 스타일
const DRAG_DROP_STYLES = `
.firebase-uploader {
  font-family: 'Roboto', 'Arial', sans-serif;
}

.firebase-uploader .drag-drop-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 180px;
  border: 2px dashed #ccc;
  border-radius: 8px;
  padding: 20px;
  text-align: center;
  margin-bottom: 20px;
  transition: all 0.3s ease;
  cursor: pointer;
  background-color: #f9f9f9;
  position: relative;
}

.firebase-uploader .drag-drop-area.dragover {
  border-color: #4CAF50;
  background-color: rgba(76, 175, 80, 0.1);
}

.firebase-uploader .drag-drop-area.has-image {
  border-color: #2196F3;
  background-color: rgba(33, 150, 243, 0.1);
}

.firebase-uploader .drag-drop-area img.preview {
  max-width: 120px;
  max-height: 120px;
  object-fit: contain;
  margin-bottom: 10px;
}

.firebase-uploader .drag-drop-area .icon {
  font-size: 32px;
  margin-bottom: 10px;
  color: #888;
}

.firebase-uploader .drag-drop-area .drop-text {
  font-size: 14px;
  color: #666;
}

.firebase-uploader .drag-drop-area .file-name {
  font-size: 12px;
  color: #333;
  max-width: 90%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 8px;
}

.firebase-uploader .upload-container {
  display: flex;
  justify-content: space-between;
  width: 100%;
  margin-bottom: 20px;
}

.firebase-uploader .upload-container .drag-drop-area {
  width: 48%;
  margin: 0;
}

.firebase-uploader .upload-action-buttons {
  display: flex;
  justify-content: center;
  margin-top: 10px;
}

.firebase-uploader .upload-action-buttons button {
  margin: 0 5px;
  padding: 8px 16px;
  border-radius: 4px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.firebase-uploader .upload-action-buttons button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.firebase-uploader .btn-primary {
  background-color: #2196F3;
  color: white;
  border: none;
}

.firebase-uploader .btn-primary:hover:not(:disabled) {
  background-color: #0b7dda;
}

.firebase-uploader .btn-secondary {
  background-color: #f1f1f1;
  color: #333;
  border: 1px solid #ddd;
}

.firebase-uploader .btn-secondary:hover:not(:disabled) {
  background-color: #e1e1e1;
}

.firebase-uploader .progress-container {
  width: 100%;
  margin-top: 10px;
}

.firebase-uploader .progress-bar {
  height: 4px;
  width: 100%;
  background-color: #e0e0e0;
  border-radius: 2px;
  overflow: hidden;
}

.firebase-uploader .progress-bar-fill {
  height: 100%;
  background-color: #2196F3;
  width: 0%;
  transition: width 0.3s ease;
}

.firebase-uploader .progress-text {
  font-size: 12px;
  color: #666;
  text-align: center;
  margin-top: 5px;
}

.firebase-uploader .status-message {
  margin-top: 10px;
  padding: 8px;
  border-radius: 4px;
  font-size: 14px;
  display: none;
}

.firebase-uploader .status-message.success {
  background-color: rgba(76, 175, 80, 0.1);
  color: #2e7d32;
  border: 1px solid #a5d6a7;
  display: block;
}

.firebase-uploader .status-message.error {
  background-color: rgba(244, 67, 54, 0.1);
  color: #c62828;
  border: 1px solid #ef9a9a;
  display: block;
}

.firebase-uploader .status-message.info {
  background-color: rgba(33, 150, 243, 0.1);
  color: #1565c0;
  border: 1px solid #90caf9;
  display: block;
}

.firebase-uploader .settings {
  margin-top: 15px;
  padding: 10px;
  background-color: #f5f5f5;
  border-radius: 4px;
  border: 1px solid #eee;
}

.firebase-uploader .settings-title {
  font-size: 14px;
  font-weight: bold;
  margin-bottom: 8px;
}

.firebase-uploader .setting-row {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}

.firebase-uploader .setting-row label {
  flex: 1;
  font-size: 14px;
  color: #333;
}

.firebase-uploader .setting-row input[type="text"],
.firebase-uploader .setting-row input[type="number"] {
  width: 150px;
  padding: 4px 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
}

.firebase-uploader .setting-row input[type="checkbox"] {
  margin-right: 5px;
}

.firebase-uploader .upload-error {
  color: #f44336;
  font-size: 12px;
  margin-top: 5px;
  display: none;
}

.firebase-uploader .upload-error.visible {
  display: block;
}

@media (max-width: 600px) {
  .firebase-uploader .upload-container {
    flex-direction: column;
  }
  
  .firebase-uploader .upload-container .drag-drop-area {
    width: 100%;
    margin-bottom: 15px;
  }
}
`;

/**
 * Firebase 업로더 컴포넌트 클래스
 */
export class FirebaseUploader {
  constructor(options = {}) {
    this.options = {
      container: null,              // 컨테이너 요소 또는 선택자
      onImagePairReady: null,       // 이미지 쌍 준비 완료 콜백
      onUploadComplete: null,       // 업로드 완료 콜백
      maxFileSize: 5 * 1024 * 1024, // 최대 파일 크기 (5MB)
      acceptedTypes: firebaseStorageUtils.ALLOWED_IMAGE_TYPES,
      showAdvancedSettings: false,  // 고급 설정 표시 여부
      defaultPublic: true,          // 기본 공개 여부
      ...options
    };
    
    this.uploadedImages = {
      original: null,
      modified: null
    };
    
    this.elements = {
      container: null,
      originalUploadArea: null,
      modifiedUploadArea: null,
      uploadButton: null,
      playButton: null,
      uploadContainer: null,
      progressBar: null,
      progressBarFill: null,
      progressText: null,
      statusMessage: null,
      settingsContainer: null,
      publicCheckbox: null,
      setIdInput: null
    };
    
    this.isUploading = false;
    
    // 스타일 삽입
    this._injectStyles();
    
    // UI 생성
    this._createUI();
    
    // 이벤트 리스너 등록
    this._setupEventListeners();
  }
  
  /**
   * CSS 스타일 삽입
   * @private
   */
  _injectStyles() {
    if (!document.getElementById('firebase-uploader-styles')) {
      const styleElement = document.createElement('style');
      styleElement.id = 'firebase-uploader-styles';
      styleElement.textContent = DRAG_DROP_STYLES;
      document.head.appendChild(styleElement);
    }
  }
  
  /**
   * UI 생성
   * @private
   */
  _createUI() {
    // 컨테이너 요소
    if (typeof this.options.container === 'string') {
      this.elements.container = document.querySelector(this.options.container);
    } else {
      this.elements.container = this.options.container;
    }
    
    if (!this.elements.container) {
      throw new Error('업로드 컨테이너 요소를 찾을 수 없습니다.');
    }
    
    // 컨테이너 클래스 추가
    this.elements.container.classList.add('firebase-uploader');
    
    // 메인 컨테이너 생성
    const uploaderContainer = document.createElement('div');
    uploaderContainer.className = 'firebase-uploader-container';
    
    // 업로드 컨테이너 생성
    this.elements.uploadContainer = document.createElement('div');
    this.elements.uploadContainer.className = 'upload-container';
    
    // 원본 이미지 업로드 영역
    this.elements.originalUploadArea = this._createDragDropArea('원본 이미지 업로드', 'original');
    
    // 수정 이미지 업로드 영역
    this.elements.modifiedUploadArea = this._createDragDropArea('수정 이미지 업로드', 'modified');
    
    // 업로드 컨테이너에 영역 추가
    this.elements.uploadContainer.appendChild(this.elements.originalUploadArea);
    this.elements.uploadContainer.appendChild(this.elements.modifiedUploadArea);
    
    // 액션 버튼 컨테이너
    const actionButtonsContainer = document.createElement('div');
    actionButtonsContainer.className = 'upload-action-buttons';
    
    // 업로드 버튼
    this.elements.uploadButton = document.createElement('button');
    this.elements.uploadButton.textContent = 'Firebase에 업로드';
    this.elements.uploadButton.className = 'btn btn-secondary';
    this.elements.uploadButton.disabled = true;
    
    // 게임 시작 버튼
    this.elements.playButton = document.createElement('button');
    this.elements.playButton.textContent = '게임 시작';
    this.elements.playButton.className = 'btn btn-primary';
    this.elements.playButton.disabled = true;
    
    actionButtonsContainer.appendChild(this.elements.uploadButton);
    actionButtonsContainer.appendChild(this.elements.playButton);
    
    // 고급 설정 컨테이너
    this.elements.settingsContainer = document.createElement('div');
    this.elements.settingsContainer.className = 'settings';
    this.elements.settingsContainer.style.display = this.options.showAdvancedSettings ? 'block' : 'none';
    
    // 설정 제목
    const settingsTitle = document.createElement('div');
    settingsTitle.className = 'settings-title';
    settingsTitle.textContent = '고급 설정';
    this.elements.settingsContainer.appendChild(settingsTitle);
    
    // 공개 여부 설정
    const publicSettingRow = document.createElement('div');
    publicSettingRow.className = 'setting-row';
    
    this.elements.publicCheckbox = document.createElement('input');
    this.elements.publicCheckbox.type = 'checkbox';
    this.elements.publicCheckbox.id = 'firebase-uploader-public';
    this.elements.publicCheckbox.checked = this.options.defaultPublic;
    
    const publicLabel = document.createElement('label');
    publicLabel.htmlFor = 'firebase-uploader-public';
    publicLabel.textContent = '공개 이미지로 설정 (모든 사용자가 볼 수 있음)';
    
    publicSettingRow.appendChild(this.elements.publicCheckbox);
    publicSettingRow.appendChild(publicLabel);
    this.elements.settingsContainer.appendChild(publicSettingRow);
    
    // 세트 ID 설정
    const setIdSettingRow = document.createElement('div');
    setIdSettingRow.className = 'setting-row';
    
    const setIdLabel = document.createElement('label');
    setIdLabel.htmlFor = 'firebase-uploader-set-id';
    setIdLabel.textContent = '이미지 세트 ID (선택사항):';
    
    this.elements.setIdInput = document.createElement('input');
    this.elements.setIdInput.type = 'text';
    this.elements.setIdInput.id = 'firebase-uploader-set-id';
    this.elements.setIdInput.placeholder = '자동 생성';
    
    setIdSettingRow.appendChild(setIdLabel);
    setIdSettingRow.appendChild(this.elements.setIdInput);
    this.elements.settingsContainer.appendChild(setIdSettingRow);
    
    // 진행 상황 컨테이너
    const progressContainer = document.createElement('div');
    progressContainer.className = 'progress-container';
    
    // 진행 표시줄
    this.elements.progressBar = document.createElement('div');
    this.elements.progressBar.className = 'progress-bar';
    
    this.elements.progressBarFill = document.createElement('div');
    this.elements.progressBarFill.className = 'progress-bar-fill';
    
    this.elements.progressBar.appendChild(this.elements.progressBarFill);
    
    // 진행 텍스트
    this.elements.progressText = document.createElement('div');
    this.elements.progressText.className = 'progress-text';
    this.elements.progressText.textContent = '준비됨';
    
    progressContainer.appendChild(this.elements.progressBar);
    progressContainer.appendChild(this.elements.progressText);
    
    // 상태 메시지
    this.elements.statusMessage = document.createElement('div');
    this.elements.statusMessage.className = 'status-message';
    
    // 컨테이너에 요소 추가
    uploaderContainer.appendChild(this.elements.uploadContainer);
    uploaderContainer.appendChild(actionButtonsContainer);
    uploaderContainer.appendChild(this.elements.settingsContainer);
    uploaderContainer.appendChild(progressContainer);
    uploaderContainer.appendChild(this.elements.statusMessage);
    
    this.elements.container.appendChild(uploaderContainer);
  }
  
  /**
   * 드래그 앤 드롭 영역 생성
   * @param {string} placeholder - 안내 텍스트
   * @param {string} type - 이미지 타입 ('original' 또는 'modified')
   * @returns {HTMLElement} 드래그 앤 드롭 영역 요소
   * @private
   */
  _createDragDropArea(placeholder, type) {
    // 드래그 앤 드롭 영역 생성
    const dropArea = document.createElement('div');
    dropArea.className = 'drag-drop-area';
    dropArea.dataset.type = type;
    
    // 아이콘 요소
    const icon = document.createElement('div');
    icon.className = 'icon';
    icon.innerHTML = '<i class="fas fa-cloud-upload-alt"></i>';
    
    // 안내 텍스트
    const dropText = document.createElement('div');
    dropText.className = 'drop-text';
    dropText.textContent = placeholder;
    
    // 이미지 미리보기
    const preview = document.createElement('img');
    preview.className = 'preview';
    preview.style.display = 'none';
    
    // 파일명 표시
    const fileName = document.createElement('div');
    fileName.className = 'file-name';
    fileName.style.display = 'none';
    
    // 오류 메시지
    const errorMessage = document.createElement('div');
    errorMessage.className = 'upload-error';
    
    // 숨겨진 파일 입력
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.style.display = 'none';
    fileInput.accept = this.options.acceptedTypes.join(',');
    
    // 요소들을 영역에 추가
    dropArea.appendChild(icon);
    dropArea.appendChild(dropText);
    dropArea.appendChild(preview);
    dropArea.appendChild(fileName);
    dropArea.appendChild(errorMessage);
    dropArea.appendChild(fileInput);
    
    return dropArea;
  }
  
  /**
   * 이벤트 리스너 설정
   * @private
   */
  _setupEventListeners() {
    // 원본 이미지 영역 이벤트
    this._setupDragDropEvents(this.elements.originalUploadArea, 'original');
    
    // 수정 이미지 영역 이벤트
    this._setupDragDropEvents(this.elements.modifiedUploadArea, 'modified');
    
    // 업로드 버튼 이벤트
    this.elements.uploadButton.addEventListener('click', () => this._handleUploadButtonClick());
    
    // 게임 시작 버튼 이벤트
    this.elements.playButton.addEventListener('click', () => this._handlePlayButtonClick());
    
    // 창 크기 변경 이벤트
    window.addEventListener('resize', () => this._handleResize());
    
    // 고급 설정 표시 토글 이벤트
    const toggleSettings = document.createElement('button');
    toggleSettings.textContent = '고급 설정';
    toggleSettings.className = 'btn btn-secondary';
    toggleSettings.style.marginTop = '10px';
    toggleSettings.addEventListener('click', () => {
      const isVisible = this.elements.settingsContainer.style.display !== 'none';
      this.elements.settingsContainer.style.display = isVisible ? 'none' : 'block';
      toggleSettings.textContent = isVisible ? '고급 설정' : '기본 설정';
    });
    
    this.elements.container.querySelector('.upload-action-buttons').appendChild(toggleSettings);
    
    // 초기 창 크기에 맞춰 조정
    this._handleResize();
  }
  
  /**
   * 드래그 앤 드롭 이벤트 설정
   * @param {HTMLElement} dropArea - 드래그 앤 드롭 영역
   * @param {string} type - 이미지 타입 ('original' 또는 'modified')
   * @private
   */
  _setupDragDropEvents(dropArea, type) {
    // 드래그 오버 이벤트
    dropArea.addEventListener('dragover', (event) => {
      event.preventDefault();
      event.stopPropagation();
      dropArea.classList.add('dragover');
    });
    
    // 드래그 리브 이벤트
    dropArea.addEventListener('dragleave', (event) => {
      event.preventDefault();
      event.stopPropagation();
      dropArea.classList.remove('dragover');
    });
    
    // 드롭 이벤트
    dropArea.addEventListener('drop', (event) => {
      event.preventDefault();
      event.stopPropagation();
      dropArea.classList.remove('dragover');
      
      if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
        this._handleFileUpload(event.dataTransfer.files[0], type);
      }
    });
    
    // 클릭 이벤트 (파일 선택 다이얼로그 열기)
    dropArea.addEventListener('click', () => {
      const fileInput = dropArea.querySelector('input[type="file"]');
      if (fileInput) {
        fileInput.click();
      }
    });
    
    // 파일 선택 이벤트
    const fileInput = dropArea.querySelector('input[type="file"]');
    fileInput.addEventListener('change', (event) => {
      if (event.target.files && event.target.files.length > 0) {
        this._handleFileUpload(event.target.files[0], type);
      }
    });
  }
  
  /**
   * 파일 업로드 처리
   * @param {File} file - 업로드된 파일
   * @param {string} type - 이미지 타입 ('original' 또는 'modified')
   * @private
   */
  async _handleFileUpload(file, type) {
    // 드롭 영역
    const dropArea = type === 'original' 
      ? this.elements.originalUploadArea 
      : this.elements.modifiedUploadArea;
    
    // 오류 메시지 요소
    const errorMessage = dropArea.querySelector('.upload-error');
    errorMessage.classList.remove('visible');
    
    // 파일 유효성 검사
    const validation = firebaseStorageUtils.validateImageFile(file);
    if (!validation.isValid) {
      errorMessage.textContent = validation.message;
      errorMessage.classList.add('visible');
      return;
    }
    
    try {
      // 이미지 로드
      const image = await firebaseStorageUtils.loadImageFromFile(file);
      
      // 드롭 영역 업데이트
      this._updateDropAreaWithImage(type, image, file.name);
      
      // 이미지 저장
      this.uploadedImages[type] = {
        file,
        image,
        url: image.src
      };
      
      // 업로드 버튼 활성화 상태 확인
      this._checkUploadReady();
    } catch (error) {
      console.error(`${type} 이미지 업로드 오류:`, error);
      errorMessage.textContent = '이미지 로드 중 오류가 발생했습니다.';
      errorMessage.classList.add('visible');
    }
  }
  
  /**
   * 드롭 영역 이미지 업데이트
   * @param {string} type - 이미지 타입 ('original' 또는 'modified')
   * @param {HTMLImageElement} image - 이미지 요소
   * @param {string} fileName - 파일 이름
   * @private
   */
  _updateDropAreaWithImage(type, image, fileName) {
    const dropArea = type === 'original' 
      ? this.elements.originalUploadArea 
      : this.elements.modifiedUploadArea;
    
    const preview = dropArea.querySelector('.preview');
    const nameElement = dropArea.querySelector('.file-name');
    const text = dropArea.querySelector('.drop-text');
    const icon = dropArea.querySelector('.icon');
    
    // 미리보기 업데이트
    preview.src = image.src;
    preview.style.display = 'block';
    
    // 파일명 업데이트
    nameElement.textContent = fileName;
    nameElement.style.display = 'block';
    
    // 스타일 업데이트
    dropArea.classList.add('has-image');
    text.textContent = '이미지 변경';
    icon.style.display = 'none';
  }
  
  /**
   * 업로드 준비 상태 확인
   * @private
   * @returns {boolean} 업로드 준비 완료 여부
   */
  _checkUploadReady() {
    // 두 이미지 모두 업로드되었는지 확인
    const isReady = this.uploadedImages.original && this.uploadedImages.modified;
    this.elements.uploadButton.disabled = !isReady;
    
    return isReady;
  }
  
  /**
   * 업로드 버튼 클릭 처리
   * @private
   */
  async _handleUploadButtonClick() {
    if (!this._checkUploadReady() || this.isUploading) {
      return;
    }
    
    try {
      this.isUploading = true;
      this._showStatus('Firebase에 이미지를 업로드하는 중...', 'info');
      this._updateProgress(0, '업로드 준비 중...');
      
      // 설정값 가져오기
      const isPublic = this.elements.publicCheckbox.checked;
      const setId = this.elements.setIdInput.value.trim() || null;
      
      // 메타데이터 준비
      const metadata = {
        title: '틀린그림찾기 이미지 세트',
        uploadedAt: new Date().toISOString(),
        width: this.uploadedImages.original.image.width,
        height: this.uploadedImages.original.image.height
      };
      
      // 업로드 진행 콜백
      const onProgress = (progress, details) => {
        this._updateProgress(
          progress, 
          `업로드 중... ${Math.round(progress)}%`
        );
      };
      
      // Firebase에 업로드
      const result = await firebaseStorageUtils.uploadImageSet(
        this.uploadedImages.original.file,
        this.uploadedImages.modified.file,
        setId,
        metadata,
        isPublic,
        onProgress
      );
      
      // 업로드 성공 처리
      this._updateProgress(100, '업로드 완료!');
      this._showStatus(`이미지 세트가 성공적으로 업로드되었습니다. (세트 ID: ${result.setId})`, 'success');
      
      // 게임 시작 버튼 활성화
      this.elements.playButton.disabled = false;
      
      // 콜백 호출
      if (typeof this.options.onUploadComplete === 'function') {
        this.options.onUploadComplete(result);
      }
      
    } catch (error) {
      console.error('Firebase 업로드 오류:', error);
      this._showStatus(`업로드 실패: ${error.message}`, 'error');
      this._updateProgress(0, '준비됨');
    } finally {
      this.isUploading = false;
    }
  }
  
  /**
   * 게임 시작 버튼 클릭 처리
   * @private
   */
  _handlePlayButtonClick() {
    // 두 이미지 모두 로드되었는지 확인
    if (!this.uploadedImages.original || !this.uploadedImages.modified) {
      this._showStatus('게임을 시작하려면 원본 이미지와 수정된 이미지를 모두 업로드해야 합니다.', 'error');
      return;
    }
    
    // 콜백 호출
    if (typeof this.options.onImagePairReady === 'function') {
      this.options.onImagePairReady(this.uploadedImages);
    }
  }
  
  /**
   * 진행 표시 업데이트
   * @param {number} percent - 진행률 (0-100)
   * @param {string} text - 진행 텍스트
   * @private
   */
  _updateProgress(percent, text) {
    this.elements.progressBarFill.style.width = `${percent}%`;
    this.elements.progressText.textContent = text || `${Math.round(percent)}%`;
  }
  
  /**
   * 상태 메시지 표시
   * @param {string} message - 메시지 내용
   * @param {string} type - 메시지 유형 ('success', 'error', 'info')
   * @private
   */
  _showStatus(message, type = 'info') {
    this.elements.statusMessage.textContent = message;
    this.elements.statusMessage.className = `status-message ${type}`;
    
    // 3초 후 자동 숨김 (오류 메시지 제외)
    if (type !== 'error') {
      setTimeout(() => {
        this.elements.statusMessage.className = 'status-message';
      }, 3000);
    }
  }
  
  /**
   * 창 크기 변경 처리
   * @private
   */
  _handleResize() {
    // 컨테이너 너비에 따라 레이아웃 조정
    if (window.innerWidth < 600) {
      this.elements.uploadContainer.style.flexDirection = 'column';
      this.elements.originalUploadArea.style.width = '100%';
      this.elements.modifiedUploadArea.style.width = '100%';
      this.elements.modifiedUploadArea.style.marginTop = '15px';
    } else {
      this.elements.uploadContainer.style.flexDirection = 'row';
      this.elements.originalUploadArea.style.width = '48%';
      this.elements.modifiedUploadArea.style.width = '48%';
      this.elements.modifiedUploadArea.style.marginTop = '0';
    }
  }
  
  /**
   * 업로더 초기화
   */
  reset() {
    // 이미지 초기화
    this.uploadedImages = {
      original: null,
      modified: null
    };
    
    // UI 초기화
    const resetDropArea = (dropArea) => {
      const preview = dropArea.querySelector('.preview');
      const nameElement = dropArea.querySelector('.file-name');
      const text = dropArea.querySelector('.drop-text');
      const icon = dropArea.querySelector('.icon');
      const fileInput = dropArea.querySelector('input[type="file"]');
      const errorMessage = dropArea.querySelector('.upload-error');
      
      preview.style.display = 'none';
      nameElement.style.display = 'none';
      dropArea.classList.remove('has-image');
      icon.style.display = 'block';
      fileInput.value = '';
      errorMessage.classList.remove('visible');
      
      // 텍스트 복원
      if (dropArea.dataset.type === 'original') {
        text.textContent = '원본 이미지 업로드';
      } else {
        text.textContent = '수정 이미지 업로드';
      }
    };
    
    resetDropArea(this.elements.originalUploadArea);
    resetDropArea(this.elements.modifiedUploadArea);
    
    // 버튼 비활성화
    this.elements.uploadButton.disabled = true;
    this.elements.playButton.disabled = true;
    
    // 진행 표시 초기화
    this._updateProgress(0, '준비됨');
    
    // 상태 메시지 초기화
    this.elements.statusMessage.className = 'status-message';
    
    // 설정 초기화
    this.elements.setIdInput.value = '';
  }
}

/**
 * Firebase 업로더 인스턴스 생성
 * @param {Object} options - 옵션
 * @returns {FirebaseUploader} 업로더 인스턴스
 */
export function createFirebaseUploader(options) {
  return new FirebaseUploader(options);
}

export default {
  FirebaseUploader,
  createFirebaseUploader
};