/**
 * firebaseHostingUtils.js
 * 
 * Firebase 호스팅을 위한 이미지 처리 및 관리 유틸리티 모듈
 * Firebase 호스팅의 정적 파일 기반 CDN을 활용하기 위한 클라이언트 측 유틸리티
 */

/**
 * Firebase 호스팅 유틸리티 클래스
 */
class FirebaseHostingUtils {
    /**
     * 생성자
     * @param {Object} config - 설정 객체
     */
    constructor(config = {}) {
        this.config = {
            hostingUrl: config.hostingUrl || '',
            imagesPath: config.imagesPath || 'images/sets',
            metadataPath: config.metadataPath || 'metadata',
            maxWidth: config.maxWidth || 1280,
            maxHeight: config.maxHeight || 1280,
            ...config
        };
    }

    /**
     * 이미지 URL 생성
     * @param {string} setId - 이미지 세트 ID
     * @param {string} type - 이미지 타입 ('original' 또는 'modified')
     * @returns {string} 이미지 URL
     */
    getImageUrl(setId, type) {
        if (!setId) {
            throw new Error('이미지 세트 ID가 필요합니다.');
        }
        
        if (type !== 'original' && type !== 'modified') {
            throw new Error('이미지 타입은 "original" 또는 "modified"여야 합니다.');
        }
        
        return `${this.config.hostingUrl}/${this.config.imagesPath}/${setId}/${type}.png`;
    }

    /**
     * 메타데이터 URL 생성
     * @param {string} setId - 이미지 세트 ID
     * @returns {string} 메타데이터 URL
     */
    getMetadataUrl(setId) {
        if (!setId) {
            throw new Error('이미지 세트 ID가 필요합니다.');
        }
        
        return `${this.config.hostingUrl}/${this.config.metadataPath}/${setId}.json`;
    }

    /**
     * 파일로부터 이미지 로드
     * @param {File} file - 이미지 파일
     * @returns {Promise<HTMLImageElement>} 이미지 요소
     */
    loadImageFromFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            
            reader.onload = (event) => {
                const img = new Image();
                
                img.onload = () => {
                    resolve(img);
                };
                
                img.onerror = () => {
                    reject(new Error('이미지 로드 중 오류가 발생했습니다.'));
                };
                
                img.src = event.target.result;
            };
            
            reader.onerror = () => {
                reject(new Error('파일 읽기 오류'));
            };
            
            reader.readAsDataURL(file);
        });
    }

    /**
     * 이미지 최적화 (크기 조정 및 품질 최적화)
     * @param {HTMLImageElement} img - 이미지 요소
     * @param {Object} options - 옵션
     * @returns {Object} 최적화된 이미지 데이터
     */
    optimizeImage(img, options = {}) {
        const opts = {
            maxWidth: options.maxWidth || this.config.maxWidth,
            maxHeight: options.maxHeight || this.config.maxHeight,
            quality: options.quality || 0.9,
            format: options.format || 'png',
            ...options
        };
        
        // 캔버스 생성
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        // 이미지 크기 계산
        let width = img.width;
        let height = img.height;
        
        if (width > opts.maxWidth || height > opts.maxHeight) {
            if (width > height) {
                height = Math.round(height * (opts.maxWidth / width));
                width = opts.maxWidth;
            } else {
                width = Math.round(width * (opts.maxHeight / height));
                height = opts.maxHeight;
            }
        }
        
        // 캔버스 크기 설정
        canvas.width = width;
        canvas.height = height;
        
        // 이미지 그리기
        ctx.drawImage(img, 0, 0, width, height);
        
        // 이미지 형식 및 MIME 타입 설정
        let mimeType;
        switch (opts.format.toLowerCase()) {
            case 'jpg':
            case 'jpeg':
                mimeType = 'image/jpeg';
                break;
            case 'webp':
                mimeType = 'image/webp';
                break;
            case 'png':
            default:
                mimeType = 'image/png';
                break;
        }
        
        // 이미지 데이터 URL 생성
        const dataUrl = canvas.toDataURL(mimeType, opts.quality);
        
        // Blob 생성
        const binaryString = atob(dataUrl.split(',')[1]);
        const len = binaryString.length;
        const arr = new Uint8Array(len);
        
        for (let i = 0; i < len; i++) {
            arr[i] = binaryString.charCodeAt(i);
        }
        
        const blob = new Blob([arr], { type: mimeType });
        
        return {
            dataUrl,
            blob,
            width,
            height,
            format: opts.format,
            size: blob.size
        };
    }

    /**
     * 이미지 세트 메타데이터 생성
     * @param {string} setId - 이미지 세트 ID
     * @param {Object} originalImageInfo - 원본 이미지 정보
     * @param {Object} modifiedImageInfo - 수정된 이미지 정보
     * @param {Object} options - 추가 옵션
     * @returns {Object} 메타데이터 객체
     */
    createMetadata(setId, originalImageInfo, modifiedImageInfo, options = {}) {
        if (!setId) {
            throw new Error('이미지 세트 ID가 필요합니다.');
        }
        
        if (!originalImageInfo || !modifiedImageInfo) {
            throw new Error('원본 이미지와 수정된 이미지 정보가 필요합니다.');
        }
        
        const metadata = {
            setId,
            name: options.name || `이미지 세트 ${setId}`,
            category: options.category || 'other',
            public: options.public !== undefined ? options.public : true,
            createdAt: options.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            images: {
                original: {
                    url: this.getImageUrl(setId, 'original'),
                    width: originalImageInfo.width,
                    height: originalImageInfo.height,
                    format: originalImageInfo.format || 'png',
                    size: originalImageInfo.size
                },
                modified: {
                    url: this.getImageUrl(setId, 'modified'),
                    width: modifiedImageInfo.width,
                    height: modifiedImageInfo.height,
                    format: modifiedImageInfo.format || 'png',
                    size: modifiedImageInfo.size
                }
            },
            differenceCount: options.differenceCount || 0,
            difficulty: options.difficulty || 'medium',
            tags: options.tags || [],
            description: options.description || ''
        };
        
        // 추가 메타데이터 병합
        if (options.additionalMetadata) {
            Object.assign(metadata, options.additionalMetadata);
        }
        
        return metadata;
    }

    /**
     * 이미지가 같은 크기인지 확인
     * @param {HTMLImageElement} img1 - 첫 번째 이미지
     * @param {HTMLImageElement} img2 - 두 번째 이미지
     * @returns {boolean} 이미지가 같은 크기인지 여부
     */
    isSameSize(img1, img2) {
        return img1.width === img2.width && img1.height === img2.height;
    }

    /**
     * 이미지 크기 맞추기
     * @param {HTMLImageElement} sourceImg - 소스 이미지
     * @param {Object} targetDimensions - 대상 크기
     * @returns {Object} 크기가 조정된 이미지 데이터
     */
    resizeToMatch(sourceImg, targetDimensions) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        canvas.width = targetDimensions.width;
        canvas.height = targetDimensions.height;
        
        ctx.drawImage(sourceImg, 0, 0, sourceImg.width, sourceImg.height, 0, 0, targetDimensions.width, targetDimensions.height);
        
        const dataUrl = canvas.toDataURL('image/png');
        
        return {
            dataUrl,
            width: targetDimensions.width,
            height: targetDimensions.height
        };
    }

    /**
     * 두 이미지의 차이점 감지 (클라이언트 측)
     * @param {HTMLImageElement} originalImg - 원본 이미지
     * @param {HTMLImageElement} modifiedImg - 수정된 이미지
     * @param {Object} options - 감지 옵션
     * @returns {Object} 감지된 차이점 정보
     */
    detectDifferences(originalImg, modifiedImg, options = {}) {
        // 이미지 크기가 같은지 확인
        if (!this.isSameSize(originalImg, modifiedImg)) {
            throw new Error('두 이미지의 크기가 같아야 합니다.');
        }
        
        const opts = {
            threshold: options.threshold || 30,
            minDiffSize: options.minDiffSize || 10,
            maxDiffCount: options.maxDiffCount || 50,
            ...options
        };
        
        const width = originalImg.width;
        const height = originalImg.height;
        
        // 원본 이미지 데이터 추출
        const originalCanvas = document.createElement('canvas');
        originalCanvas.width = width;
        originalCanvas.height = height;
        const originalCtx = originalCanvas.getContext('2d');
        originalCtx.drawImage(originalImg, 0, 0);
        const originalData = originalCtx.getImageData(0, 0, width, height).data;
        
        // 수정된 이미지 데이터 추출
        const modifiedCanvas = document.createElement('canvas');
        modifiedCanvas.width = width;
        modifiedCanvas.height = height;
        const modifiedCtx = modifiedCanvas.getContext('2d');
        modifiedCtx.drawImage(modifiedImg, 0, 0);
        const modifiedData = modifiedCtx.getImageData(0, 0, width, height).data;
        
        // 차이점 픽셀 검출
        const diffPixels = [];
        
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const index = (y * width + x) * 4;
                
                // RGB 값 차이 계산
                const rDiff = Math.abs(originalData[index] - modifiedData[index]);
                const gDiff = Math.abs(originalData[index + 1] - modifiedData[index + 1]);
                const bDiff = Math.abs(originalData[index + 2] - modifiedData[index + 2]);
                
                // 임계값보다 차이가 크면 차이점으로 간주
                if (rDiff > opts.threshold || gDiff > opts.threshold || bDiff > opts.threshold) {
                    diffPixels.push({ x, y });
                }
            }
        }
        
        // 차이점 픽셀을 클러스터링하여 의미 있는 영역으로 그룹화
        const diffAreas = this._clusterDiffPixels(diffPixels, opts.minDiffSize);
        
        return {
            diffPixels,
            diffAreas: diffAreas.slice(0, opts.maxDiffCount),
            diffCount: diffAreas.length
        };
    }

    /**
     * 차이점 픽셀을 클러스터링하여 영역으로 그룹화
     * @param {Array} diffPixels - 차이점 픽셀 목록
     * @param {number} minSize - 최소 영역 크기
     * @returns {Array} 영역 목록
     * @private
     */
    _clusterDiffPixels(diffPixels, minSize) {
        if (diffPixels.length === 0) {
            return [];
        }
        
        // 차이점 픽셀을 클러스터링하여 영역으로 그룹화
        const visited = new Set();
        const clusters = [];
        
        // 이웃 픽셀 탐색을 위한 방향 벡터
        const dx = [-1, 0, 1, -1, 1, -1, 0, 1];
        const dy = [-1, -1, -1, 0, 0, 1, 1, 1];
        
        for (const pixel of diffPixels) {
            const key = `${pixel.x},${pixel.y}`;
            
            if (visited.has(key)) {
                continue;
            }
            
            // BFS로 연결된 픽셀 탐색
            const queue = [pixel];
            const cluster = [];
            visited.add(key);
            
            while (queue.length > 0) {
                const current = queue.shift();
                cluster.push(current);
                
                // 이웃 픽셀 확인
                for (let i = 0; i < 8; i++) {
                    const nx = current.x + dx[i];
                    const ny = current.y + dy[i];
                    const nkey = `${nx},${ny}`;
                    
                    // 이웃 픽셀이 차이점이고 방문하지 않았으면 큐에 추가
                    if (!visited.has(nkey) && diffPixels.some(p => p.x === nx && p.y === ny)) {
                        queue.push({ x: nx, y: ny });
                        visited.add(nkey);
                    }
                }
            }
            
            // 최소 크기 이상인 클러스터만 추가
            if (cluster.length >= minSize) {
                // 영역의 경계 계산
                let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
                
                for (const p of cluster) {
                    minX = Math.min(minX, p.x);
                    minY = Math.min(minY, p.y);
                    maxX = Math.max(maxX, p.x);
                    maxY = Math.max(maxY, p.y);
                }
                
                clusters.push({
                    center: {
                        x: Math.round((minX + maxX) / 2),
                        y: Math.round((minY + maxY) / 2)
                    },
                    boundingBox: {
                        x: minX,
                        y: minY,
                        width: maxX - minX + 1,
                        height: maxY - minY + 1
                    },
                    pixels: cluster,
                    size: cluster.length
                });
            }
        }
        
        // 크기가 큰 순서로 정렬
        return clusters.sort((a, b) => b.size - a.size);
    }
}

// 기본 인스턴스 생성
const firebaseHostingUtils = new FirebaseHostingUtils({
    hostingUrl: 'https://test-1f8e4.web.app'
});

export { FirebaseHostingUtils };
export default firebaseHostingUtils;