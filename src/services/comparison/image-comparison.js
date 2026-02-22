/**
 * @fileoverview 이미지 비교 알고리즘 메인 클래스
 */

import { ModuleInterface } from '../../core/module-interface.js';
import { DifferenceDetector } from './difference-detector.js';
import { RegionAnalyzer } from './region-analyzer.js';

export class ImageComparison extends ModuleInterface {
  constructor(options = {}) {
    super();
    
    this.options = {
      threshold: options.threshold || 30,
      minDiffSize: options.minDiffSize || 10,
      ignoreColors: options.ignoreColors || false,
      maxRegionCount: options.maxRegionCount || 20
    };
    
    this.detector = null;
    this.analyzer = null;
    this.isAnalyzing = false;
    this.lastComparisonTime = 0;
  }

  async initialize() {
    this.logger.info('이미지 비교 모듈 초기화');
    this.detector = new DifferenceDetector(this.options);
    this.analyzer = new RegionAnalyzer(this.options);
    return Promise.resolve();
  }

  async dispose() {
    this.logger.info('이미지 비교 모듈 해제');
    return Promise.resolve();
  }

  async compareImages(imageData1, imageData2) {
    if (this.isAnalyzing) {
      return Promise.reject(new Error('이미 분석 중인 작업이 있습니다.'));
    }

    this.isAnalyzing = true;
    const startTime = performance.now();
    
    try {
      if (imageData1.width !== imageData2.width || imageData1.height !== imageData2.height) {
        throw new Error('두 이미지의 크기가 다릅니다.');
      }

      const diffPoints = await this.detector.detectDifferences(imageData1, imageData2);
      const diffRegions = this.analyzer.analyzeRegions(diffPoints, imageData1.width, imageData1.height);
      
      this.lastComparisonTime = performance.now() - startTime;
      
      return {
        diffPoints,
        diffRegions,
        totalDifferences: diffRegions.length,
        processingTime: this.lastComparisonTime
      };
    } catch (error) {
      this.logger.error('이미지 비교 중 오류 발생:', error);
      throw error;
    } finally {
      this.isAnalyzing = false;
    }
  }

  getRegionAtPoint(x, y, regions, tolerance = 5) {
    return this.analyzer.findRegionAtPoint(x, y, regions, tolerance);
  }

  updateConfig(options = {}) {
    Object.assign(this.options, options);
    
    if (this.detector) this.detector.updateConfig(this.options);
    if (this.analyzer) this.analyzer.updateConfig(this.options);
    
    this.logger.info('이미지 비교 설정 업데이트됨', this.options);
  }
}
