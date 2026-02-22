/**
 * firebaseStorageUtils.js
 * 
 * Firebase Storage를 사용한 이미지 파일 관리 유틸리티
 * 이미지 업로드, 다운로드, 목록 조회 및 메타데이터 관리 기능 제공
 */

// 허용된 이미지 타입
const ALLOWED_IMAGE_TYPES = [
  'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'
];

// 최대 파일 크기 (5MB)
const MAX_FILE_SIZE = 5 * 1024 * 1024;

/**
 * Firebase Storage 레퍼런스 가져오기
 * @returns {Object} Firebase Storage 레퍼런스
 */
export function getStorageRef() {
  if (!firebase.apps.length) {
    throw new Error('Firebase가 초기화되지 않았습니다.');
  }
  
  return firebase.storage().ref();
}

/**
 * 현재 사용자 ID 가져오기 (익명 사용자도 포함)
 * @returns {string} 사용자 ID
 */
export function getCurrentUserId() {
  const user = firebase.auth().currentUser;
  return user ? user.uid : 'anonymous';
}

/**
 * 이미지 세트 스토리지 경로 생성
 * @param {string} setId - 이미지 세트 ID
 * @param {boolean} isPublic - 공개 이미지 여부
 * @returns {string} 스토리지 경로
 */
export function getImageSetPath(setId, isPublic = false) {
  if (isPublic) {
    return `public/images/sets/${setId}`;
  } else {
    const userId = getCurrentUserId();
    return `users/${userId}/images/sets/${setId}`;
  }
}

/**
 * 이미지 파일 유효성 검사
 * @param {File} file - 검사할 파일
 * @returns {Object} 유효성 검사 결과 {isValid, message}
 */
export function validateImageFile(file) {
  if (!file) {
    return { isValid: false, message: '파일이 선택되지 않았습니다.' };
  }
  
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return { 
      isValid: false, 
      message: '지원되지 않는 파일 형식입니다. 이미지 파일(.jpg, .png, .gif 등)만 업로드 가능합니다.' 
    };
  }
  
  if (file.size > MAX_FILE_SIZE) {
    return { 
      isValid: false, 
      message: `파일 크기가 너무 큽니다. 최대 ${MAX_FILE_SIZE / (1024 * 1024)}MB까지 업로드 가능합니다.` 
    };
  }
  
  return { isValid: true, message: '유효한 이미지 파일입니다.' };
}

/**
 * 이미지 파일 업로드
 * @param {File} file - 업로드할 이미지 파일
 * @param {string} path - 스토리지 경로
 * @param {string} filename - 파일 이름 (기본값: 원본 파일명)
 * @param {Object} metadata - 파일 메타데이터
 * @param {Function} onProgress - 진행 상황 콜백 함수
 * @returns {Promise<Object>} 업로드 결과 {url, metadata, path}
 */
export async function uploadImage(file, path, filename = null, metadata = {}, onProgress = null) {
  try {
    // 파일 유효성 검사
    const validation = validateImageFile(file);
    if (!validation.isValid) {
      throw new Error(validation.message);
    }
    
    // 파일명 설정
    const finalFilename = filename || file.name;
    
    // 스토리지 레퍼런스 설정
    const storageRef = getStorageRef();
    const fileRef = storageRef.child(`${path}/${finalFilename}`);
    
    // 메타데이터 설정
    const fileMetadata = {
      contentType: file.type,
      customMetadata: {
        uploadedBy: getCurrentUserId(),
        originalFilename: file.name,
        uploadedAt: new Date().toISOString(),
        ...metadata
      }
    };
    
    // 업로드 작업 생성
    const uploadTask = fileRef.put(file, fileMetadata);
    
    // 진행 상황 이벤트 핸들러 등록
    if (onProgress) {
      uploadTask.on('state_changed', 
        (snapshot) => {
          const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          onProgress(progress, snapshot);
        }
      );
    }
    
    // 업로드 완료 대기
    const snapshot = await uploadTask;
    
    // 다운로드 URL 가져오기
    const downloadUrl = await snapshot.ref.getDownloadURL();
    
    // 메타데이터 가져오기
    const fullMetadata = await snapshot.ref.getMetadata();
    
    return {
      url: downloadUrl,
      metadata: fullMetadata,
      path: snapshot.ref.fullPath
    };
  } catch (error) {
    console.error("이미지 업로드 실패:", error);
    throw error;
  }
}

/**
 * 이미지 세트 업로드 (원본 및 수정 이미지)
 * @param {File} originalFile - 원본 이미지 파일
 * @param {File} modifiedFile - 수정된 이미지 파일
 * @param {string} setId - 이미지 세트 ID (자동 생성 시 null)
 * @param {Object} metadata - 이미지 세트 메타데이터
 * @param {boolean} isPublic - 공개 이미지 여부
 * @param {Function} onProgress - 진행 상황 콜백 함수
 * @returns {Promise<Object>} 업로드 결과 {setId, original, modified, metadata}
 */
export async function uploadImageSet(
  originalFile,
  modifiedFile,
  setId = null,
  metadata = {},
  isPublic = false,
  onProgress = null
) {
  try {
    // 세트 ID 생성 (제공되지 않은 경우)
    const finalSetId = setId || `set_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    
    // 스토리지 경로 생성
    const basePath = getImageSetPath(finalSetId, isPublic);
    
    // 메타데이터 준비
    const setMetadata = {
      setId: finalSetId,
      isPublic,
      createdAt: new Date().toISOString(),
      createdBy: getCurrentUserId(),
      ...metadata
    };
    
    // 업로드 진행 상황 핸들러
    let originalProgress = 0;
    let modifiedProgress = 0;
    
    const handleProgress = (type) => (progress) => {
      if (type === 'original') {
        originalProgress = progress;
      } else {
        modifiedProgress = progress;
      }
      
      if (onProgress) {
        // 전체 진행률 계산 (원본 50%, 수정본 50% 비중)
        const totalProgress = (originalProgress + modifiedProgress) / 2;
        onProgress(totalProgress, { original: originalProgress, modified: modifiedProgress });
      }
    };
    
    // 원본 이미지 업로드
    const originalResult = await uploadImage(
      originalFile,
      basePath,
      'original.png',
      { type: 'original', ...setMetadata },
      handleProgress('original')
    );
    
    // 수정 이미지 업로드
    const modifiedResult = await uploadImage(
      modifiedFile,
      basePath,
      'modified.png',
      { type: 'modified', ...setMetadata },
      handleProgress('modified')
    );
    
    // 메타데이터 파일 생성
    const metadataJson = JSON.stringify({
      ...setMetadata,
      originalUrl: originalResult.url,
      modifiedUrl: modifiedResult.url,
      originalPath: originalResult.path,
      modifiedPath: modifiedResult.path,
      thumbnailUrl: modifiedResult.url, // 기본적으로 수정 이미지를 썸네일로 사용
    });
    
    // 메타데이터를 Blob으로 변환
    const metadataBlob = new Blob([metadataJson], { type: 'application/json' });
    
    // 메타데이터 파일 업로드
    const metadataResult = await uploadImage(
      metadataBlob,
      basePath,
      'metadata.json',
      { type: 'metadata', ...setMetadata }
    );
    
    // Firestore에 메타데이터 저장 (선택적)
    if (firebase.firestore) {
      try {
        await firebase.firestore().collection('imageSets').doc(finalSetId).set({
          ...setMetadata,
          originalUrl: originalResult.url,
          modifiedUrl: modifiedResult.url,
          thumbnailUrl: modifiedResult.url,
          storagePath: basePath,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      } catch (firestoreError) {
        console.warn("Firestore 메타데이터 저장 실패:", firestoreError);
        // Firestore 저장 실패해도 진행 (선택적 기능)
      }
    }
    
    // 결과 반환
    return {
      setId: finalSetId,
      original: originalResult,
      modified: modifiedResult,
      metadata: {
        ...setMetadata,
        storagePath: basePath,
        metadataPath: metadataResult.path
      }
    };
  } catch (error) {
    console.error("이미지 세트 업로드 실패:", error);
    throw error;
  }
}

/**
 * 이미지 세트 메타데이터 가져오기
 * @param {string} setId - 이미지 세트 ID
 * @param {boolean} isPublic - 공개 이미지 여부
 * @returns {Promise<Object>} 이미지 세트 메타데이터
 */
export async function getImageSetMetadata(setId, isPublic = false) {
  try {
    // 경로 생성
    const basePath = getImageSetPath(setId, isPublic);
    
    // Firestore에서 메타데이터 가져오기 시도
    if (firebase.firestore) {
      try {
        const doc = await firebase.firestore().collection('imageSets').doc(setId).get();
        if (doc.exists) {
          return doc.data();
        }
      } catch (firestoreError) {
        console.warn("Firestore에서 메타데이터 로드 실패:", firestoreError);
        // Firestore 실패 시 Storage에서 대체
      }
    }
    
    // Storage에서 메타데이터 파일 가져오기
    const storageRef = getStorageRef();
    const metadataRef = storageRef.child(`${basePath}/metadata.json`);
    
    // 메타데이터 다운로드
    const url = await metadataRef.getDownloadURL();
    const response = await fetch(url);
    const metadata = await response.json();
    
    return metadata;
  } catch (error) {
    console.error("이미지 세트 메타데이터 가져오기 실패:", error);
    throw error;
  }
}

/**
 * 이미지 세트 URL 가져오기
 * @param {string} setId - 이미지 세트 ID
 * @param {boolean} isPublic - 공개 이미지 여부
 * @returns {Promise<Object>} 이미지 URL {original, modified, thumbnail}
 */
export async function getImageSetUrls(setId, isPublic = false) {
  try {
    // 메타데이터에서 URL 가져오기
    const metadata = await getImageSetMetadata(setId, isPublic);
    
    return {
      original: metadata.originalUrl,
      modified: metadata.modifiedUrl,
      thumbnail: metadata.thumbnailUrl || metadata.modifiedUrl
    };
  } catch (error) {
    // 메타데이터 파일이 없는 경우, 직접 URL 가져오기
    const basePath = getImageSetPath(setId, isPublic);
    const storageRef = getStorageRef();
    
    const [originalUrl, modifiedUrl] = await Promise.all([
      storageRef.child(`${basePath}/original.png`).getDownloadURL(),
      storageRef.child(`${basePath}/modified.png`).getDownloadURL()
    ]);
    
    return {
      original: originalUrl,
      modified: modifiedUrl,
      thumbnail: modifiedUrl
    };
  }
}

/**
 * 공개 이미지 세트 목록 가져오기
 * @param {number} limit - 결과 제한 수
 * @param {string} startAfter - 페이지네이션 시작점
 * @returns {Promise<Array>} 이미지 세트 목록
 */
export async function getPublicImageSets(limit = 10, startAfter = null) {
  try {
    // Firestore 사용 가능 시
    if (firebase.firestore) {
      let query = firebase.firestore()
        .collection('imageSets')
        .where('isPublic', '==', true)
        .orderBy('createdAt', 'desc')
        .limit(limit);
      
      // 페이지네이션
      if (startAfter) {
        query = query.startAfter(startAfter);
      }
      
      const snapshot = await query.get();
      
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } else {
      // Firestore 없을 경우, Storage 폴더 구조 탐색 (제한적)
      console.warn("Firestore를 사용할 수 없어 공개 이미지 세트 목록 가져오기가 제한됩니다.");
      const storageRef = getStorageRef();
      const publicSetsRef = storageRef.child('public/images/sets');
      
      // Storage는 폴더 목록 지원이 제한적이므로 실제 구현은 더 복잡함
      // 이 기능은 Firestore 사용을 권장
      return [];
    }
  } catch (error) {
    console.error("공개 이미지 세트 목록 가져오기 실패:", error);
    throw error;
  }
}

/**
 * 사용자의 이미지 세트 목록 가져오기
 * @param {string} userId - 사용자 ID (기본값: 현재 사용자)
 * @param {number} limit - 결과 제한 수
 * @param {string} startAfter - 페이지네이션 시작점
 * @returns {Promise<Array>} 이미지 세트 목록
 */
export async function getUserImageSets(userId = null, limit = 10, startAfter = null) {
  try {
    const uid = userId || getCurrentUserId();
    
    // Firestore 사용 가능 시
    if (firebase.firestore) {
      let query = firebase.firestore()
        .collection('imageSets')
        .where('createdBy', '==', uid)
        .orderBy('createdAt', 'desc')
        .limit(limit);
      
      // 페이지네이션
      if (startAfter) {
        query = query.startAfter(startAfter);
      }
      
      const snapshot = await query.get();
      
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } else {
      // Firestore 없을 경우, 제한적 기능
      console.warn("Firestore를 사용할 수 없어 사용자 이미지 세트 목록 가져오기가 제한됩니다.");
      return [];
    }
  } catch (error) {
    console.error("사용자 이미지 세트 목록 가져오기 실패:", error);
    throw error;
  }
}

/**
 * 이미지 세트 삭제
 * @param {string} setId - 이미지 세트 ID
 * @param {boolean} isPublic - 공개 이미지 여부
 * @returns {Promise<boolean>} 삭제 성공 여부
 */
export async function deleteImageSet(setId, isPublic = false) {
  try {
    // 경로 생성
    const basePath = getImageSetPath(setId, isPublic);
    const storageRef = getStorageRef();
    
    // 이미지 파일 삭제
    await Promise.all([
      storageRef.child(`${basePath}/original.png`).delete(),
      storageRef.child(`${basePath}/modified.png`).delete(),
      storageRef.child(`${basePath}/metadata.json`).delete().catch(() => {})
    ]);
    
    // Firestore 메타데이터 삭제 (선택적)
    if (firebase.firestore) {
      try {
        await firebase.firestore().collection('imageSets').doc(setId).delete();
      } catch (firestoreError) {
        console.warn("Firestore 메타데이터 삭제 실패:", firestoreError);
      }
    }
    
    return true;
  } catch (error) {
    console.error("이미지 세트 삭제 실패:", error);
    throw error;
  }
}

/**
 * 파일을 Base64 문자열로 인코딩
 * @param {File} file - 파일 객체
 * @returns {Promise<string>} Base64 인코딩된 문자열
 */
export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('파일 읽기 실패'));
    reader.readAsDataURL(file);
  });
}

/**
 * Base64 문자열에서 Image 객체 생성
 * @param {string} base64 - Base64 인코딩된 이미지 데이터
 * @returns {Promise<HTMLImageElement>} 이미지 객체
 */
export function base64ToImage(base64) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지 로드 실패'));
    img.src = base64;
  });
}

/**
 * 파일에서 Image 객체 로드
 * @param {File} file - 이미지 파일
 * @returns {Promise<HTMLImageElement>} 이미지 객체
 */
export async function loadImageFromFile(file) {
  const base64 = await fileToBase64(file);
  return base64ToImage(base64);
}

export default {
  getStorageRef,
  getCurrentUserId,
  getImageSetPath,
  validateImageFile,
  uploadImage,
  uploadImageSet,
  getImageSetMetadata,
  getImageSetUrls,
  getPublicImageSets,
  getUserImageSets,
  deleteImageSet,
  fileToBase64,
  base64ToImage,
  loadImageFromFile,
  ALLOWED_IMAGE_TYPES,
  MAX_FILE_SIZE
};