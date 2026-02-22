/**
 * @fileoverview 인증 및 로그인 페이지 관리를 담당하는 클래스
 */

import eventBus, { EVENTS } from '../core/event-bus';
import { BaseModule } from '../core/module-interface.js';
import { safeGetElement } from '../utils/common.js';

/**
 * 인증 관리자 클래스
 * 로그인 페이지 이벤트 및 화면 전환을 처리합니다.
 */
export class AuthManager extends BaseModule {
    constructor(config = {}) {
        super();
        this.config = {
            loginPageId: 'login-page',
            gameContainerId: 'game-container',
            guestButtonId: 'guest-play-button',
            loginButtonId: 'login-button',
            ...config
        };

        this.elements = {};
        this.isInitialized = false;
    }

    async init() {
        if (this.isInitialized) return;

        // Selectors with # prefix for IDs
        this.elements.loginPage = safeGetElement(`#${this.config.loginPageId}`);
        this.elements.gameContainer = safeGetElement(`#${this.config.gameContainerId}`);
        this.elements.guestButton = safeGetElement(`#${this.config.guestButtonId}`);
        this.elements.loginButton = safeGetElement(`#${this.config.loginButtonId}`);

        this.setupEventListeners();
        this.isInitialized = true;
        console.log('Auth Manager initialized');
    }

    setupEventListeners() {
        if (this.elements.guestButton) {
            this.elements.guestButton.addEventListener('click', () => this.handleGuestLogin());
        }

        if (this.elements.loginButton) {
            this.elements.loginButton.addEventListener('click', () => this.handleGoogleLogin());
        }
    }

    handleGuestLogin() {
        console.log('Guest login requested');
        this.transitionToGame();
    }

    handleGoogleLogin() {
        console.log('Google login requested');
        // 실제 구글 로그인 로직은 여기에 구현 (Firebase Auth 등)
        // 임시로 바로 게임으로 전환
        this.transitionToGame();
    }

    transitionToGame() {
        if (this.elements.loginPage) {
            this.elements.loginPage.style.display = 'none';
        }
        if (this.elements.gameContainer) {
            this.elements.gameContainer.style.display = 'block';
        }

        // 게임 시작 이벤트 발행
        eventBus.emit(EVENTS.GAME_START);
    }

    async dispose() {
        this.elements = {};
        this.isInitialized = false;
    }
}
