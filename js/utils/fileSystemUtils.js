/**
 * fileSystemUtils.js
 * 
 * 파일 시스템 접근 및 이미지 파일 처리를 위한 유틸리티 모듈
 * HTML5 File API를 활용한 파일 접근, 폴더 구조 탐색, 이미지 패턴 인식 등의 기능 제공
 */

// 파일 확장자 검증 (이미지 파일만 허용)
const ALLOWED_IMAGE_TYPES = [
  'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'
];

// 원본/수정 이미지 쌍 패턴 정규식
const ORIGINAL_FILE_PATTERN = /original\.(jpe?g|png|gif|webp|svg)$/i;
const MODIFIED_FILE_PATTERN = /modified\.(jpe?g|png|gif|webp|svg)$/i;

/**
 * 파일 시스템 액세스 지원 여부 확인
 * @returns {boolean} 파일 시스템 액세스 지원 여부
 */
export function isFileSystemAccessSupported() {
  return 'showDirectoryPicker' in window;
}

/**
 * 폴더 선택 다이얼로그 열기
 * @returns {Promise<FileSystemDirectoryHandle>} 선택된 폴더 핸들
 */
export async function openDirectoryPicker() {
  try {
    if (!isFileSystemAccessSupported()) {
      throw new Error('이 브라우저는 파일 시스템 액세스 API를 지원하지 않습니다.');
    }
    
    return await window.showDirectoryPicker();
  } catch (error) {
    console.error('폴더 선택 오류:', error);
    throw error;
  }
}

/**
 * 디렉토리 핸들에서 모든 이미지 파일 가져오기
 * @param {FileSystemDirectoryHandle} directoryHandle - 디렉토리 핸들
 * @returns {Promise<Object>} 이미지 파일 객체 ({file, handle, type})의 배열
 */
export async function getAllImagesFromDirectory(directoryHandle) {
  const imageFiles = [];
  
  try {
    // 디렉토리의 모든 파일과 폴더 순회
    for await (const [name, handle] of directoryHandle.entries()) {
      if (handle.kind === 'file') {
        // 파일인 경우
        try {
          const file = await handle.getFile();
          
          // 이미지 파일만 필터링
          if (ALLOWED_IMAGE_TYPES.includes(file.type)) {
            const fileType = ORIGINAL_FILE_PATTERN.test(name) ? 'original' : 
                           MODIFIED_FILE_PATTERN.test(name) ? 'modified' : 'other';
            
            imageFiles.push({
              file,
              handle,
              name,
              type: fileType
            });
          }
        } catch (error) {
          console.warn(`파일 ${name} 처리 실패:`, error);
        }
      } else if (handle.kind === 'directory') {
        // 하위 디렉토리인 경우 재귀적으로 처리
        try {
          const subDirImages = await getAllImagesFromDirectory(handle);
          imageFiles.push(...subDirImages);
        } catch (error) {
          console.warn(`서브디렉토리 ${name} 처리 실패:`, error);
        }
      }
    }
  } catch (error) {
    console.error('디렉토리에서 이미지 파일 가져오기 실패:', error);
    throw error;
  }
  
  return imageFiles;
}

/**
 * 원본-수정 이미지 쌍 인식 및 그룹화
 * @param {Array} imageFiles - 이미지 파일 객체 배열
 * @returns {Array} 원본-수정 이미지 쌍 배열 ({original, modified, directory})
 */
export function identifyImagePairs(imageFiles) {
  const imagePairs = [];
  const directoryMap = new Map(); // 디렉토리별 이미지 그룹화
  
  // 이미지를 디렉토리별로 그룹화
  for (const imageFile of imageFiles) {
    const path = imageFile.handle.name;
    const directory = path.substring(0, path.lastIndexOf('/')) || '/';
    
    if (!directoryMap.has(directory)) {
      directoryMap.set(directory, { original: null, modified: null, other: [] });
    }
    
    const dirGroup = directoryMap.get(directory);
    
    // 이미지 유형에 따라 분류
    if (imageFile.type === 'original') {
      dirGroup.original = imageFile;
    } else if (imageFile.type === 'modified') {
      dirGroup.modified = imageFile;
    } else {
      dirGroup.other.push(imageFile);
    }
  }
  
  // 원본-수정 쌍 식별
  for (const [directory, group] of directoryMap.entries()) {
    if (group.original && group.modified) {
      imagePairs.push({
        original: group.original,
        modified: group.modified,
        directory
      });
    } else if (group.other.length >= 2) {
      // original/modified 명명 규칙이 없는 경우, 파일 이름으로 유추
      const sortedFiles = [...group.other].sort((a, b) => a.name.localeCompare(b.name));
      
      if (sortedFiles.length >= 2) {
        // 첫 두 파일을 원본과 수정 이미지로 간주
        imagePairs.push({
          original: sortedFiles[0],
          modified: sortedFiles[1],
          directory,
          isInferred: true // 유추된 쌍임을 표시
        });
      }
    }
  }
  
  return imagePairs;
}

/**
 * 이미지 파일을 Base64 문자열로 변환
 * @param {File} file - 이미지 파일
 * @returns {Promise<string>} Base64 문자열
 */
export function imageFileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('이미지 파일 읽기 실패'));
    
    reader.readAsDataURL(file);
  });
}

/**
 * 이미지 파일을 Image 객체로 변환
 * @param {File} file - 이미지 파일
 * @returns {Promise<HTMLImageElement>} Image 객체
 */
export function loadImageFromFile(file) {
  return new Promise(async (resolve, reject) => {
    try {
      const dataUrl = await imageFileToBase64(file);
      const img = new Image();
      
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('이미지 로딩 실패'));
      
      img.src = dataUrl;
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * 원본-수정 이미지 쌍의 메타데이터 추출
 * @param {Object} imagePair - 원본-수정 이미지 쌍 객체
 * @returns {Promise<Object>} 메타데이터 객체
 */
export async function extractImagePairMetadata(imagePair) {
  try {
    const [originalImage, modifiedImage] = await Promise.all([
      loadImageFromFile(imagePair.original.file),
      loadImageFromFile(imagePair.modified.file)
    ]);
    
    const metadata = {
      directory: imagePair.directory,
      originalFile: imagePair.original.name,
      modifiedFile: imagePair.modified.name,
      originalSize: imagePair.original.file.size,
      modifiedSize: imagePair.modified.file.size,
      width: originalImage.width,
      height: originalImage.height,
      isInferred: imagePair.isInferred || false,
      timestamp: new Date().toISOString()
    };
    
    return metadata;
  } catch (error) {
    console.error('이미지 쌍 메타데이터 추출 실패:', error);
    throw error;
  }
}

/**
 * 이미지 쌍을 게임 형식으로 준비
 * @param {Object} imagePair - 원본-수정 이미지 쌍 객체
 * @returns {Promise<Object>} 게임용 이미지 데이터
 */
export async function prepareImagePairForGame(imagePair) {
  try {
    // 이미지 로드
    const originalImg = await loadImageFromFile(imagePair.original.file);
    const modifiedImg = await loadImageFromFile(imagePair.modified.file);
    
    // 메타데이터 생성
    const metadata = await extractImagePairMetadata(imagePair);
    
    // 이미지 메모리 URL 생성
    const originalURL = originalImg.src;
    const modifiedURL = modifiedImg.src;
    
    return {
      original: {
        url: originalURL,
        image: originalImg,
        file: imagePair.original.file
      },
      modified: {
        url: modifiedURL,
        image: modifiedImg,
        file: imagePair.modified.file
      },
      metadata
    };
  } catch (error) {
    console.error('게임용 이미지 쌍 준비 실패:', error);
    throw error;
  }
}

/**
 * Blob 객체로부터 임시 URL 생성 (메모리 관리용)
 * @param {Blob} blob - Blob 또는 File 객체
 * @returns {string} 임시 URL
 */
export function createObjectURL(blob) {
  return URL.createObjectURL(blob);
}

/**
 * 임시 URL 해제 (메모리 관리용)
 * @param {string} url - 해제할 URL
 */
export function revokeObjectURL(url) {
  URL.revokeObjectURL(url);
}

/**
 * 이미지 파일 드롭 이벤트 처리기
 * @param {DragEvent} event - 드래그 이벤트
 * @returns {Promise<Array>} 드롭된 파일 배열
 */
export function handleFileDrop(event) {
  return new Promise((resolve, reject) => {
    try {
      // 기본 동작 방지
      event.preventDefault();
      
      const files = [];
      
      // DataTransfer 객체에서 파일 추출
      if (event.dataTransfer.items) {
        // DataTransferItemList API 사용
        for (let i = 0; i < event.dataTransfer.items.length; i++) {
          const item = event.dataTransfer.items[i];
          
          if (item.kind === 'file') {
            const file = item.getAsFile();
            
            // 이미지 파일인지 확인
            if (file && ALLOWED_IMAGE_TYPES.includes(file.type)) {
              const fileType = ORIGINAL_FILE_PATTERN.test(file.name) ? 'original' : 
                             MODIFIED_FILE_PATTERN.test(file.name) ? 'modified' : 'other';
              
              files.push({
                file,
                name: file.name,
                type: fileType
              });
            }
          }
        }
      } else {
        // 레거시 FileList API 사용
        for (let i = 0; i < event.dataTransfer.files.length; i++) {
          const file = event.dataTransfer.files[i];
          
          // 이미지 파일인지 확인
          if (ALLOWED_IMAGE_TYPES.includes(file.type)) {
            const fileType = ORIGINAL_FILE_PATTERN.test(file.name) ? 'original' : 
                           MODIFIED_FILE_PATTERN.test(file.name) ? 'modified' : 'other';
            
            files.push({
              file,
              name: file.name,
              type: fileType
            });
          }
        }
      }
      
      resolve(files);
    } catch (error) {
      console.error('파일 드롭 처리 오류:', error);
      reject(error);
    }
  });
}

// 드래그 앤 드롭 UI용 헬퍼 함수
export const dragDropHelpers = {
  /**
   * 드래그 영역에 드래그 오버 이벤트 처리
   * @param {Event} event - 드래그 오버 이벤트
   */
  handleDragOver(event) {
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'copy';
    event.currentTarget.classList.add('dragover');
  },
  
  /**
   * 드래그 영역에서 드래그 리브 이벤트 처리
   * @param {Event} event - 드래그 리브 이벤트
   */
  handleDragLeave(event) {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.classList.remove('dragover');
  },
  
  /**
   * 드래그 영역에 드롭 이벤트 처리
   * @param {Event} event - 드롭 이벤트
   * @param {Function} callback - 파일 처리 콜백
   */
  async handleDrop(event, callback) {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.classList.remove('dragover');
    
    try {
      const files = await handleFileDrop(event);
      
      if (typeof callback === 'function') {
        callback(files);
      }
    } catch (error) {
      console.error('드롭 처리 오류:', error);
    }
  }
};

export default {
  isFileSystemAccessSupported,
  openDirectoryPicker,
  getAllImagesFromDirectory,
  identifyImagePairs,
  imageFileToBase64,
  loadImageFromFile,
  extractImagePairMetadata,
  prepareImagePairForGame,
  createObjectURL,
  revokeObjectURL,
  handleFileDrop,
  dragDropHelpers
};