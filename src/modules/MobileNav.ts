export class MobileNav {
    private toggle: HTMLButtonElement | null;
    private menu: HTMLElement | null;

    constructor() {
        this.toggle = document.getElementById('mobile-nav-toggle') as HTMLButtonElement | null;
        this.menu = document.getElementById('mobile-nav');

        this.init();
    }

    private init() {
        if (!this.toggle || !this.menu) return;

        this.toggle.addEventListener('click', () => {
            this.isOpen() ? this.close() : this.open();
        });

        // Close after choosing a section; the anchor itself handles the scroll
        this.menu.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => this.close());
        });

        document.addEventListener('keydown', (e: KeyboardEvent) => {
            if (e.key === 'Escape' && this.isOpen()) {
                this.close();
                this.toggle?.focus();
            }
        });

        // Close when tapping outside the menu
        document.addEventListener('click', (e: MouseEvent) => {
            const target = e.target as Node;
            if (this.isOpen() && !this.menu?.contains(target) && !this.toggle?.contains(target)) {
                this.close();
            }
        });
    }

    private isOpen(): boolean {
        return this.toggle?.getAttribute('aria-expanded') === 'true';
    }

    private open() {
        if (!this.toggle || !this.menu) return;
        this.menu.hidden = false;
        this.toggle.setAttribute('aria-expanded', 'true');
        this.toggle.setAttribute('aria-label', 'Zavřít navigaci');
    }

    private close() {
        if (!this.toggle || !this.menu) return;
        this.menu.hidden = true;
        this.toggle.setAttribute('aria-expanded', 'false');
        this.toggle.setAttribute('aria-label', 'Otevřít navigaci');
    }
}
