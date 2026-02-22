/**
 * imageUploader.js
 * 
 * 이미지 업로더 모듈
 * Firebase Storage를 통한 이미지 업로드 및 관리 기능 제공
 */

import { FirebaseUploader } from '../../utils/firebaseUploader.js';
import firebaseStorageUtils from '../../utils/firebaseStorageUtils.js';

/**
 * ImageUploader 클래스
 * 틀린그림찾기 게임을 위한 이미지 업로드 및 관리 기능 제공
 */
export class ImageUploader {
  constructor(options = {}) {
    this.options = {
      gameStartCallback: null,
      uploadContainerId: 'upload-container',
      showAdvancedSettings: false,
      defaultPublic: true,
      maxFileSize: 8 * 1024 * 1024, // 8MB
      ...options
    };
    
    this.uploadedImages = {
      original: null,
      modified: null,
      isUploaded: false,
      firebaseRef: null
    };
    
    this.firebaseUploader = null;
    
    // 초기화
    this._initialize();
  }
  
  /**
   * 초기화 함수
   * @private
   */
  _initialize() {
    // Firebase 사용 가능 여부 확인
    this._checkFirebaseAvailability();
    
    // Firebase 업로더 인스턴스 생성
    this.firebaseUploader = new FirebaseUploader({
      container: document.getElementById(this.options.uploadContainerId),
      onImagePairReady: (imagePair) => this._handleImagePairReady(imagePair),
      onUploadComplete: (result) => this._handleUploadComplete(result),
      showAdvancedSettings: this.options.showAdvancedSettings,
      defaultPublic: this.options.defaultPublic,
      maxFileSize: this.options.maxFileSize
    });
  }
  
  /**
   * Firebase 사용 가능 여부 확인
   * @private
   */
  _checkFirebaseAvailability() {
    if (!window.firebase) {
      console.error('Firebase SDK를 찾을 수 없습니다.');
      // 오류 메시지 표시
      const container = document.getElementById(this.options.uploadContainerId);
      if (container) {
        const errorMessage = document.createElement('div');
        errorMessage.className = 'firebase-error-message';
        errorMessage.textContent = 'Firebase SDK를 로드할 수 없습니다. 이미지 업로드 기능이 제한됩니다.';
        errorMessage.style.color = '#f44336';
        errorMessage.style.padding = '10px';
        errorMessage.style.border = '1px solid #f44336';
        errorMessage.style.borderRadius = '4px';
        errorMessage.style.marginBottom = '15px';
        container.appendChild(errorMessage);
      }
      return false;
    }
    
    try {
      // Firebase 초기화 여부 확인
      if (!firebase.apps.length) {
        console.warn('Firebase가 아직 초기화되지 않았습니다.');
        return false;
      }
      
      return true;
    } catch (error) {
      console.error('Firebase 확인 오류:', error);
      return false;
    }
  }
  
  /**
   * 이미지 쌍 준비 완료 핸들러
   * @param {Object} imagePair - 이미지 쌍 객체
   * @private
   */
  _handleImagePairReady(imagePair) {
    // 업로드된 이미지 저장
    this.uploadedImages = {
      original: {
        image: imagePair.original.image,
        file: imagePair.original.file,
        url: imagePair.original.url
      },
      modified: {
        image: imagePair.modified.image,
        file: imagePair.modified.file,
        url: imagePair.modified.url
      },
      isUploaded: true,
      firebaseRef: null // Firebase에 업로드되지 않은 상태
    };
    
    // 게임 시작 콜백 호출
    if (typeof this.options.gameStartCallback === 'function') {
      this.options.gameStartCallback(this.uploadedImages);
    }
  }
  
  /**
   * Firebase 업로드 완료 핸들러
   * @param {Object} result - 업로드 결과
   * @private
   */
  _handleUploadComplete(result) {
    // Firebase 참조 정보 저장
    this.uploadedImages.firebaseRef = {
      setId: result.setId,
      original: result.original,
      modified: result.modified,
      metadata: result.metadata
    };
    
    // 로컬 이미지 URL은 이미 설정되어 있음
    this.uploadedImages.isUploaded = true;
    
    // 이벤트 발생 (다른 컴포넌트에서 수신 가능)
    const event = new CustomEvent('imageSetUploaded', { 
      detail: { 
        setId: result.setId,
        isPublic: result.metadata.isPublic
      } 
    });
    document.dispatchEvent(event);
  }
  
  /**
   * 이미지 세트 목록 가져오기
   * @param {boolean} publicOnly - 공개 이미지만 가져올지 여부
   * @param {number} limit - 결과 제한 수
   * @returns {Promise<Array>} 이미지 세트 목록
   */
  async getImageSets(publicOnly = true, limit = 10) {
    try {
      if (publicOnly) {
        return await firebaseStorageUtils.getPublicImageSets(limit);
      } else {
        return await firebaseStorageUtils.getUserImageSets(null, limit);
      }
    } catch (error) {
      console.error('이미지 세트 목록 가져오기 실패:', error);
      return [];
    }
  }
  
  /**
   * 이미지 세트 로드
   * @param {string} setId - 이미지 세트 ID
   * @param {boolean} isPublic - 공개 이미지 여부
   * @returns {Promise<Object>} 이미지 URL 및 메타데이터
   */
  async loadImageSet(setId, isPublic = true) {
    try {
      // 이미지 URL 가져오기
      const urls = await firebaseStorageUtils.getImageSetUrls(setId, isPublic);
      
      // 메타데이터 가져오기
      const metadata = await firebaseStorageUtils.getImageSetMetadata(setId, isPublic);
      
      // 이미지 로드
      const [originalImage, modifiedImage] = await Promise.all([
        this._loadImage(urls.original),
        this._loadImage(urls.modified)
      ]);
      
      // 이미지 정보 업데이트
      this.uploadedImages = {
        original: {
          image: originalImage,
          url: urls.original
        },
        modified: {
          image: modifiedImage,
          url: urls.modified
        },
        isUploaded: true,
        firebaseRef: {
          setId,
          metadata
        }
      };
      
      return {
        images: this.uploadedImages,
        metadata
      };
    } catch (error) {
      console.error('이미지 세트 로드 실패:', error);
      throw error;
    }
  }
  
  /**
   * URL에서 이미지 로드
   * @param {string} url - 이미지 URL
   * @returns {Promise<HTMLImageElement>} 이미지 요소
   * @private
   */
  _loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('이미지 로드 실패'));
      image.src = url;
    });
  }
  
  /**
   * 이미지 세트 삭제
   * @param {string} setId - 이미지 세트 ID
   * @param {boolean} isPublic - 공개 이미지 여부
   * @returns {Promise<boolean>} 삭제 성공 여부
   */
  async deleteImageSet(setId, isPublic = false) {
    try {
      await firebaseStorageUtils.deleteImageSet(setId, isPublic);
      
      // 현재 로드된 이미지가 삭제된 세트인 경우 초기화
      if (this.uploadedImages.firebaseRef && this.uploadedImages.firebaseRef.setId === setId) {
        this.reset();
      }
      
      return true;
    } catch (error) {
      console.error('이미지 세트 삭제 실패:', error);
      throw error;
    }
  }
  
  /**
   * 업로더 초기화
   */
  reset() {
    this.uploadedImages = {
      original: null,
      modified: null,
      isUploaded: false,
      firebaseRef: null
    };
    
    if (this.firebaseUploader) {
      this.firebaseUploader.reset();
    }
  }
  
  /**
   * 업로드된 이미지 가져오기
   * @returns {Object} 업로드된 이미지 객체
   */
  getUploadedImages() {
    return this.uploadedImages;
  }
  
  /**
   * 이미지가 업로드되었는지 확인
   * @returns {boolean} 업로드 상태
   */
  hasUploadedImages() {
    return this.uploadedImages.isUploaded;
  }
}

/**
 * 업로더 인스턴스 생성 함수
 * @param {Object} options - 업로더 옵션
 * @returns {ImageUploader} 업로더 인스턴스
 */
export function createImageUploader(options) {
  return new ImageUploader(options);
}

export default {
  ImageUploader,
  createImageUploader
};