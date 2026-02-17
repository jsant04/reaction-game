
        // Game States
        const STATE = {
            IDLE: 'idle',
            WAITING: 'waiting',
            STIMULUS: 'stimulus',
            RESULT: 'result',
            FALSE_START: 'false_start'
        };
        
        // Main Game Class
        class ReactionGame {
            constructor() {
                this.state = STATE.IDLE;
                this.attempts = [];
                this.stimulusTime = null;
                this.timeoutId = null;
                
                // Three.js components
                this.scene = null;
                this.camera = null;
                this.renderer = null;
                this.currentShape = null;
                this.ambientLight = null;
                this.pointLight = null;
                this.animationId = null;
                
                this.init();
            }
            
            init() {
                this.setupThreeJS();
                this.setupEventListeners();
                this.updateUI();
                this.animate();
            }
            
            setupThreeJS() {
                const container = document.getElementById('canvas-container');
                
                // Create scene
                this.scene = new THREE.Scene();
                this.scene.background = new THREE.Color(0x1E293B);
                
                // Setup camera
                this.camera = new THREE.PerspectiveCamera(
                    75,
                    container.clientWidth / container.clientHeight,
                    0.1,
                    1000
                );
                this.camera.position.z = 5;
                
                // Create renderer
                this.renderer = new THREE.WebGLRenderer({ antialias: true });
                this.renderer.setSize(container.clientWidth, container.clientHeight);
                this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
                container.appendChild(this.renderer.domElement);
                
                // Add lighting
                this.ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
                this.scene.add(this.ambientLight);
                
                this.pointLight = new THREE.PointLight(0xffffff, 1);
                this.pointLight.position.set(5, 5, 5);
                this.scene.add(this.pointLight);
                
                // Handle window resize
                window.addEventListener('resize', () => this.onWindowResize());
            }
            
            onWindowResize() {
                const container = document.getElementById('canvas-container');
                if (!container || !this.camera || !this.renderer) return;
                
                this.camera.aspect = container.clientWidth / container.clientHeight;
                this.camera.updateProjectionMatrix();
                this.renderer.setSize(container.clientWidth, container.clientHeight);
            }
            
            setupEventListeners() {
                const startBtn = document.getElementById('start-btn');
                const resetBtn = document.getElementById('reset-btn');
                const container = document.getElementById('canvas-container');
                
                if (startBtn) startBtn.addEventListener('click', () => this.start());
                if (resetBtn) resetBtn.addEventListener('click', () => this.resetStats());
                if (container) container.addEventListener('click', () => this.handleClick());
            }
            
            createShape(type, color) {
                // Remove existing shape
                if (this.currentShape) {
                    this.scene.remove(this.currentShape);
                    if (this.currentShape.geometry) this.currentShape.geometry.dispose();
                    if (this.currentShape.material) this.currentShape.material.dispose();
                    this.currentShape = null;
                }
                
                let geometry;
                const material = new THREE.MeshPhongMaterial({ 
                    color: color,
                    shininess: 100,
                    specular: 0x444444
                });
                
                // Create different shapes for different states
                switch(type) {
                    case 'torus':
                        geometry = new THREE.TorusGeometry(1, 0.4, 16, 100);
                        break;
                    case 'sphere':
                        geometry = new THREE.SphereGeometry(1.2, 32, 32);
                        break;
                    case 'cube':
                        geometry = new THREE.BoxGeometry(2, 2, 2);
                        break;
                    case 'octahedron':
                        geometry = new THREE.OctahedronGeometry(1.5);
                        break;
                    case 'dodecahedron':
                        geometry = new THREE.DodecahedronGeometry(1.3);
                        break;
                    default:
                        geometry = new THREE.TorusKnotGeometry(1, 0.3, 100, 16);
                }
                
                this.currentShape = new THREE.Mesh(geometry, material);
                this.currentShape.scale.set(0.01, 0.01, 0.01);
                this.scene.add(this.currentShape);
                
                // Animate entry
                this.animateShapeEntry();
            }
            
            animateShapeEntry() {
                if (!this.currentShape) return;
                
                const targetScale = 1;
                const duration = 300;
                const startTime = Date.now();
                
                const animateScale = () => {
                    if (!this.currentShape) return;
                    
                    const elapsed = Date.now() - startTime;
                    const progress = Math.min(elapsed / duration, 1);
                    const eased = 1 - Math.pow(1 - progress, 3);
                    
                    this.currentShape.scale.set(eased, eased, eased);
                    
                    if (progress < 1) {
                        requestAnimationFrame(animateScale);
                    }
                };
                
                animateScale();
            }
            
            animate() {
                this.animationId = requestAnimationFrame(() => this.animate());
                
                if (this.currentShape) {
                    const time = Date.now() * 0.001;
                    
                    switch(this.state) {
                        case STATE.WAITING:
                            // Slow, calming rotation
                            this.currentShape.rotation.x = time * 0.3;
                            this.currentShape.rotation.y = time * 0.2;
                            break;
                            
                        case STATE.STIMULUS:
                            // Fast, attention-grabbing animation
                            this.currentShape.rotation.x = time * 2;
                            this.currentShape.rotation.y = time * 1.5;
                            this.currentShape.rotation.z = time * 1.8;
                            const pulse = 1 + Math.sin(time * 4) * 0.15;
                            this.currentShape.scale.set(pulse, pulse, pulse);
                            break;
                            
                        case STATE.RESULT:
                            // Gentle floating
                            this.currentShape.rotation.y = time * 0.5;
                            this.currentShape.position.y = Math.sin(time * 2) * 0.2;
                            break;
                            
                        case STATE.FALSE_START:
                            // Wobble effect
                            this.currentShape.rotation.x = Math.sin(time * 8) * 0.3;
                            this.currentShape.rotation.z = Math.cos(time * 8) * 0.3;
                            break;
                    }
                }
                
                if (this.renderer && this.scene && this.camera) {
                    this.renderer.render(this.scene, this.camera);
                }
            }
            
            start() {
                // Only allow start from idle, result, or false start states
                if (this.state !== STATE.IDLE && 
                    this.state !== STATE.RESULT && 
                    this.state !== STATE.FALSE_START) {
                    return;
                }
                
                this.state = STATE.WAITING;
                this.updateUI();
                
                // Create waiting shape (amber torus)
                this.createShape('torus', 0xF59E0B);
                
                // Random delay between 1-5 seconds
                const delay = 1000 + Math.random() * 4000;
                
                this.timeoutId = setTimeout(() => {
                    this.showStimulus();
                }, delay);
            }
            
            showStimulus() {
                this.state = STATE.STIMULUS;
                this.stimulusTime = performance.now();
                this.updateUI();
                
                // Create stimulus shape (bright green dodecahedron)
                this.createShape('dodecahedron', 0x10B981);
                
                // Enhance lighting for emphasis
                this.pointLight.color.setHex(0x10B981);
                this.pointLight.intensity = 1.5;
            }
            
            handleClick() {
                if (this.state === STATE.WAITING) {
                    // False start detected
                    this.falseStart();
                } else if (this.state === STATE.STIMULUS) {
                    // Valid reaction
                    this.recordReaction();
                }
            }
            
            falseStart() {
                clearTimeout(this.timeoutId);
                this.state = STATE.FALSE_START;
                this.updateUI();
                
                // Create error shape (red octahedron)
                this.createShape('octahedron', 0xEF4444);
                this.pointLight.color.setHex(0xEF4444);
                this.pointLight.intensity = 1.5;
                
                // Auto-reset after 2 seconds
                setTimeout(() => {
                    this.state = STATE.IDLE;
                    this.updateUI();
                    this.resetLighting();
                }, 2000);
            }
            
            recordReaction() {
                const reactionTime = Math.round(performance.now() - this.stimulusTime);
                this.attempts.push(reactionTime);
                
                this.state = STATE.RESULT;
                this.updateUI();
                this.updateStats();
                
                // Create result shape (blue sphere)
                this.createShape('sphere', 0x3B82F6);
                this.resetLighting();
                
                // Show result for 2.5 seconds, then return to idle
                setTimeout(() => {
                    this.state = STATE.IDLE;
                    this.updateUI();
                }, 2500);
            }
            
            resetLighting() {
                if (this.pointLight) {
                    this.pointLight.color.setHex(0xffffff);
                    this.pointLight.intensity = 1;
                }
            }
            
            updateUI() {
                const message = document.getElementById('state-message');
                const instructions = document.getElementById('instructions');
                const startBtn = document.getElementById('start-btn');
                const container = document.getElementById('canvas-container');
                
                if (!message || !instructions || !startBtn || !container) return;
                
                // Reset classes
                message.classList.remove('pulse');
                container.classList.remove('clickable');
                message.classList.add('fade-in');
                
                switch(this.state) {
                    case STATE.IDLE:
                        message.textContent = 'Click "Start" to begin';
                        message.style.color = '#F1F5F9';
                        instructions.textContent = 'When the green shape appears, click as fast as you can!';
                        instructions.style.display = 'block';
                        startBtn.disabled = false;
                        startBtn.textContent = this.attempts.length > 0 ? 'Try Again' : 'Start';
                        break;
                        
                    case STATE.WAITING:
                        message.textContent = 'Get Ready...';
                        message.style.color = '#F59E0B';
                        instructions.textContent = 'Wait for the green signal';
                        instructions.style.display = 'block';
                        startBtn.disabled = true;
                        container.classList.add('clickable');
                        break;
                        
                    case STATE.STIMULUS:
                        message.textContent = '🎯 CLICK NOW!';
                        message.style.color = '#10B981';
                        message.classList.add('pulse');
                        instructions.style.display = 'none';
                        startBtn.disabled = true;
                        container.classList.add('clickable');
                        break;
                        
                    case STATE.RESULT:
                        const lastTime = this.attempts[this.attempts.length - 1];
                        message.textContent = `${lastTime} ms`;
                        message.style.color = '#3B82F6';
                        instructions.textContent = this.getFeedback(lastTime);
                        instructions.style.display = 'block';
                        startBtn.disabled = false;
                        startBtn.textContent = 'Try Again';
                        break;
                        
                    case STATE.FALSE_START:
                        message.textContent = '❌ Too Early!';
                        message.style.color = '#EF4444';
                        instructions.textContent = 'Wait for the green signal before clicking';
                        instructions.style.display = 'block';
                        startBtn.disabled = true;
                        break;
                }
            }
            
            getFeedback(time) {
                if (time < 180) return '🔥 Lightning fast! Elite reflexes!';
                if (time < 220) return '⚡ Excellent reaction time!';
                if (time < 260) return '👍 Great job! Very quick!';
                if (time < 300) return '✓ Good reaction time';
                if (time < 350) return '💪 Keep practicing!';
                return '🎯 Try to react faster!';
            }
            
            updateStats() {
                const attemptsEl = document.getElementById('attempts');
                const bestTimeEl = document.getElementById('best-time');
                const bestUnitEl = document.getElementById('best-unit');
                const avgTimeEl = document.getElementById('avg-time');
                const avgUnitEl = document.getElementById('avg-unit');
                
                if (!attemptsEl || !bestTimeEl || !avgTimeEl) return;
                
                attemptsEl.textContent = this.attempts.length;
                
                if (this.attempts.length > 0) {
                    // Calculate best time
                    const best = Math.min(...this.attempts);
                    bestTimeEl.textContent = best;
                    if (bestUnitEl) bestUnitEl.style.display = 'inline';
                    
                    // Calculate average time
                    const sum = this.attempts.reduce((a, b) => a + b, 0);
                    const avg = Math.round(sum / this.attempts.length);
                    avgTimeEl.textContent = avg;
                    if (avgUnitEl) avgUnitEl.style.display = 'inline';
                } else {
                    bestTimeEl.textContent = '--';
                    if (bestUnitEl) bestUnitEl.style.display = 'none';
                    avgTimeEl.textContent = '--';
                    if (avgUnitEl) avgUnitEl.style.display = 'none';
                }
            }
            
            resetStats() {
                if (!confirm('Are you sure you want to reset all statistics?')) {
                    return;
                }
                
                this.attempts = [];
                this.updateStats();
                
                // Clear the scene
                if (this.currentShape) {
                    this.scene.remove(this.currentShape);
                    if (this.currentShape.geometry) this.currentShape.geometry.dispose();
                    if (this.currentShape.material) this.currentShape.material.dispose();
                    this.currentShape = null;
                }
                
                this.state = STATE.IDLE;
                this.updateUI();
                this.resetLighting();
            }
            
            cleanup() {
                // Clean up Three.js resources
                if (this.animationId) {
                    cancelAnimationFrame(this.animationId);
                }
                
                if (this.currentShape) {
                    this.scene.remove(this.currentShape);
                    if (this.currentShape.geometry) this.currentShape.geometry.dispose();
                    if (this.currentShape.material) this.currentShape.material.dispose();
                }
                
                if (this.renderer) {
                    this.renderer.dispose();
                }
                
                if (this.timeoutId) {
                    clearTimeout(this.timeoutId);
                }
            }
        }
        
        // Initialize the game
        let game = null;
        
        try {
            game = new ReactionGame();
        } catch (error) {
            console.error('Failed to initialize game:', error);
            const container = document.getElementById('canvas-container');
            if (container) {
                container.innerHTML = '<div style="padding: 2rem; text-align: center; color: #EF4444;">Failed to initialize 3D graphics. Please ensure your browser supports WebGL.</div>';
            }
        }
        
        // Cleanup on page unload
        window.addEventListener('beforeunload', () => {
            if (game) {
                game.cleanup();
            }
        });