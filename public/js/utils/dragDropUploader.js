/**
 * dragDropUploader.js
 * 
 * 드래그 앤 드롭 방식의 이미지 업로드 UI 컴포넌트
 * 사용자가 로컬 이미지 파일을 드래그하여 원본/수정 이미지를 업로드할 수 있는 기능 제공
 */

import fileSystemUtils from './fileSystemUtils.js';

// 드래그 앤 드롭 영역 스타일
const DRAG_DROP_STYLES = `
.drag-drop-area {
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
}

.drag-drop-area.dragover {
  border-color: #4CAF50;
  background-color: rgba(76, 175, 80, 0.1);
}

.drag-drop-area.has-image {
  border-color: #2196F3;
  background-color: rgba(33, 150, 243, 0.1);
}

.drag-drop-area img.preview {
  max-width: 120px;
  max-height: 120px;
  object-fit: contain;
  margin-bottom: 10px;
}

.drag-drop-area .icon {
  font-size: 32px;
  margin-bottom: 10px;
  color: #888;
}

.drag-drop-area .drop-text {
  font-size: 14px;
  color: #666;
}

.drag-drop-area .file-name {
  font-size: 12px;
  color: #333;
  max-width: 90%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 8px;
}

.upload-container {
  display: flex;
  justify-content: space-between;
  width: 100%;
  margin-bottom: 20px;
}

.upload-container .drag-drop-area {
  width: 48%;
  margin: 0;
}

.upload-action-buttons {
  display: flex;
  justify-content: center;
  margin-top: 10px;
}

.upload-action-buttons button {
  margin: 0 5px;
}

.progress-bar {
  height: 4px;
  width: 100%;
  background-color: #e0e0e0;
  border-radius: 2px;
  margin-top: 10px;
  overflow: hidden;
}

.progress-bar-fill {
  height: 100%;
  background-color: #2196F3;
  width: 0%;
  transition: width 0.3s ease;
}
`;

/**
 * 드래그 앤 드롭 업로더 컴포넌트 클래스
 */
export class DragDropUploader {
  constructor(options = {}) {
    this.options = {
      container: null,
      onImagePairReady: null,
      maxFileSize: 5 * 1024 * 1024, // 5MB
      acceptedTypes: fileSystemUtils.ALLOWED_IMAGE_TYPES,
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
      folderUploadButton: null,
      playButton: null,
      uploadContainer: null,
      progressBar: null,
      progressBarFill: null
    };
    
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
    if (!document.getElementById('drag-drop-uploader-styles')) {
      const styleElement = document.createElement('style');
      styleElement.id = 'drag-drop-uploader-styles';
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
    
    // 폴더 업로드 버튼
    this.elements.folderUploadButton = document.createElement('button');
    this.elements.folderUploadButton.textContent = '폴더 선택';
    this.elements.folderUploadButton.className = 'btn btn-secondary';
    
    // 게임 시작 버튼
    this.elements.playButton = document.createElement('button');
    this.elements.playButton.textContent = '게임 시작';
    this.elements.playButton.className = 'btn btn-primary';
    this.elements.playButton.disabled = true;
    
    actionButtonsContainer.appendChild(this.elements.folderUploadButton);
    actionButtonsContainer.appendChild(this.elements.playButton);
    
    // 진행 표시줄
    this.elements.progressBar = document.createElement('div');
    this.elements.progressBar.className = 'progress-bar';
    this.elements.progressBar.style.display = 'none';
    
    this.elements.progressBarFill = document.createElement('div');
    this.elements.progressBarFill.className = 'progress-bar-fill';
    
    this.elements.progressBar.appendChild(this.elements.progressBarFill);
    
    // 컨테이너에 요소 추가
    this.elements.container.appendChild(this.elements.uploadContainer);
    this.elements.container.appendChild(actionButtonsContainer);
    this.elements.container.appendChild(this.elements.progressBar);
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
    
    // 폴더 선택 버튼 이벤트
    if (fileSystemUtils.isFileSystemAccessSupported()) {
      this.elements.folderUploadButton.addEventListener('click', () => this._handleFolderSelect());
    } else {
      this.elements.folderUploadButton.disabled = true;
      this.elements.folderUploadButton.title = '이 브라우저는 폴더 선택을 지원하지 않습니다.';
    }
    
    // 게임 시작 버튼 이벤트
    this.elements.playButton.addEventListener('click', () => this._handlePlayButtonClick());
    
    // 창 크기 변경 이벤트
    window.addEventListener('resize', () => this._handleResize());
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
      fileSystemUtils.dragDropHelpers.handleDragOver(event);
    });
    
    // 드래그 리브 이벤트
    dropArea.addEventListener('dragleave', (event) => {
      fileSystemUtils.dragDropHelpers.handleDragLeave(event);
    });
    
    // 드롭 이벤트
    dropArea.addEventListener('drop', async (event) => {
      await fileSystemUtils.dragDropHelpers.handleDrop(event, (files) => {
        // 첫 번째 이미지 파일만 사용
        const imageFile = files[0];
        if (imageFile) {
          this._handleFileUpload(imageFile.file, type);
        }
      });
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
    // 파일 유형 검증
    if (!this.options.acceptedTypes.includes(file.type)) {
      alert('지원되지 않는 파일 형식입니다. 이미지 파일(.jpg, .png, .gif 등)만 업로드 가능합니다.');
      return;
    }
    
    // 파일 크기 검증
    if (file.size > this.options.maxFileSize) {
      alert(`파일 크기가 너무 큽니다. 최대 ${this.options.maxFileSize / (1024 * 1024)}MB까지 업로드 가능합니다.`);
      return;
    }
    
    try {
      // 업로드 시작 표시
      this._showProgress(0);
      
      // 이미지 로드
      const image = await fileSystemUtils.loadImageFromFile(file);
      
      // 드롭 영역 업데이트
      this._updateDropAreaWithImage(type, image, file.name);
      
      // 이미지 저장
      this.uploadedImages[type] = {
        file,
        image,
        url: image.src
      };
      
      // 업로드 완료 표시
      this._showProgress(100);
      
      // 이미지 쌍 준비 상태 확인
      this._checkImagePairReady();
    } catch (error) {
      console.error(`${type} 이미지 업로드 오류:`, error);
      alert('이미지 업로드 중 오류가 발생했습니다.');
      this._hideProgress();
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
   * 폴더 선택 처리
   * @private
   */
  async _handleFolderSelect() {
    try {
      // 폴더 선택 다이얼로그 열기
      const dirHandle = await fileSystemUtils.openDirectoryPicker();
      
      // 진행 표시 시작
      this._showProgress(10);
      
      // 이미지 파일 가져오기
      const imageFiles = await fileSystemUtils.getAllImagesFromDirectory(dirHandle);
      
      // 진행 표시 업데이트
      this._showProgress(50);
      
      // 이미지 쌍 식별
      const imagePairs = fileSystemUtils.identifyImagePairs(imageFiles);
      
      if (imagePairs.length === 0) {
        alert('선택한 폴더에서 사용 가능한 이미지 쌍을 찾을 수 없습니다. original.png와 modified.png 이름 형식을 사용하세요.');
        this._hideProgress();
        return;
      }
      
      // 첫 번째 이미지 쌍 사용
      const firstPair = imagePairs[0];
      
      // 이미지 쌍 처리
      const gameReadyPair = await fileSystemUtils.prepareImagePairForGame(firstPair);
      
      // 진행 표시 업데이트
      this._showProgress(80);
      
      // 드롭 영역 업데이트
      this._updateDropAreaWithImage('original', gameReadyPair.original.image, firstPair.original.name);
      this._updateDropAreaWithImage('modified', gameReadyPair.modified.image, firstPair.modified.name);
      
      // 이미지 저장
      this.uploadedImages = {
        original: gameReadyPair.original,
        modified: gameReadyPair.modified
      };
      
      // 진행 표시 완료
      this._showProgress(100);
      
      // 이미지 쌍 준비 상태 확인
      this._checkImagePairReady();
    } catch (error) {
      console.error('폴더 선택 오류:', error);
      
      // 사용자 취소가 아닌 경우에만 오류 표시
      if (error.name !== 'AbortError') {
        alert('폴더에서 이미지를 가져오는 중 오류가 발생했습니다.');
      }
      
      this._hideProgress();
    }
  }
  
  /**
   * 이미지 쌍 준비 상태 확인
   * @private
   */
  _checkImagePairReady() {
    // 두 이미지 모두 업로드되었는지 확인
    const isReady = this.uploadedImages.original && this.uploadedImages.modified;
    this.elements.playButton.disabled = !isReady;
    
    return isReady;
  }
  
  /**
   * 게임 시작 버튼 클릭 처리
   * @private
   */
  _handlePlayButtonClick() {
    if (!this._checkImagePairReady()) {
      alert('게임을 시작하려면 원본 이미지와 수정된 이미지를 모두 업로드해야 합니다.');
      return;
    }
    
    // 콜백 함수 호출
    if (typeof this.options.onImagePairReady === 'function') {
      this.options.onImagePairReady(this.uploadedImages);
    }
  }
  
  /**
   * 진행 표시줄 표시
   * @param {number} percent - 진행률 (0-100)
   * @private
   */
  _showProgress(percent) {
    this.elements.progressBar.style.display = 'block';
    this.elements.progressBarFill.style.width = `${percent}%`;
  }
  
  /**
   * 진행 표시줄 숨김
   * @private
   */
  _hideProgress() {
    setTimeout(() => {
      this.elements.progressBarFill.style.width = '0%';
      setTimeout(() => {
        this.elements.progressBar.style.display = 'none';
      }, 300);
    }, 500);
  }
  
  /**
   * 창 크기 변경 처리
   * @private
   */
  _handleResize() {
    // 필요한 경우 레이아웃 조정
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
      
      preview.style.display = 'none';
      nameElement.style.display = 'none';
      dropArea.classList.remove('has-image');
      icon.style.display = 'block';
      fileInput.value = '';
      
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
    this.elements.playButton.disabled = true;
    
    // 진행 표시줄 숨김
    this._hideProgress();
  }
}

export default DragDropUploader;