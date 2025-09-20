export class NoiseGenerator {
    constructor() {
        this.gradients = [];
        this.permutation = [];
        
        this.initializeGradients();
        this.initializePermutation();
    }
    
    initializeGradients() {
        for (let i = 0; i < 256; i++) {
            const angle = Math.random() * Math.PI * 2;
            this.gradients[i] = {
                x: Math.cos(angle),
                y: Math.sin(angle),
                z: Math.sin(angle + Math.PI / 3)
            };
        }
    }
    
    initializePermutation() {
        for (let i = 0; i < 256; i++) {
            this.permutation[i] = i;
        }
        
        for (let i = 255; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.permutation[i], this.permutation[j]] = [this.permutation[j], this.permutation[i]];
        }
        
        for (let i = 0; i < 256; i++) {
            this.permutation[256 + i] = this.permutation[i];
        }
    }
    
    fade(t) {
        return t * t * t * (t * (t * 6 - 15) + 10);
    }
    
    lerp(a, b, t) {
        return a + t * (b - a);
    }
    
    dot2D(gradient, x, y) {
        return gradient.x * x + gradient.y * y;
    }
    
    dot3D(gradient, x, y, z) {
        return gradient.x * x + gradient.y * y + gradient.z * z;
    }
    
    noise2D(x, y) {
        const X = Math.floor(x) & 255;
        const Y = Math.floor(y) & 255;
        
        x -= Math.floor(x);
        y -= Math.floor(y);
        
        const u = this.fade(x);
        const v = this.fade(y);
        
        const A = this.permutation[X] + Y;
        const B = this.permutation[X + 1] + Y;
        
        const gradA = this.gradients[this.permutation[A] & 255];
        const gradB = this.gradients[this.permutation[B] & 255];
        const gradC = this.gradients[this.permutation[A + 1] & 255];
        const gradD = this.gradients[this.permutation[B + 1] & 255];
        
        const aa = this.dot2D(gradA, x, y);
        const ba = this.dot2D(gradB, x - 1, y);
        const ab = this.dot2D(gradC, x, y - 1);
        const bb = this.dot2D(gradD, x - 1, y - 1);
        
        const result = this.lerp(
            this.lerp(aa, ba, u),
            this.lerp(ab, bb, u),
            v
        );
        
        return result;
    }
    
    noise3D(x, y, z) {
        const X = Math.floor(x) & 255;
        const Y = Math.floor(y) & 255;
        const Z = Math.floor(z) & 255;
        
        x -= Math.floor(x);
        y -= Math.floor(y);
        z -= Math.floor(z);
        
        const u = this.fade(x);
        const v = this.fade(y);
        const w = this.fade(z);
        
        const A = this.permutation[X] + Y;
        const AA = this.permutation[A] + Z;
        const AB = this.permutation[A + 1] + Z;
        const B = this.permutation[X + 1] + Y;
        const BA = this.permutation[B] + Z;
        const BB = this.permutation[B + 1] + Z;
        
        const gradAAA = this.gradients[this.permutation[AA] & 255];
        const gradBAA = this.gradients[this.permutation[BA] & 255];
        const gradABA = this.gradients[this.permutation[AB] & 255];
        const gradBBA = this.gradients[this.permutation[BB] & 255];
        const gradAAB = this.gradients[this.permutation[AA + 1] & 255];
        const gradBAB = this.gradients[this.permutation[BA + 1] & 255];
        const gradABB = this.gradients[this.permutation[AB + 1] & 255];
        const gradBBB = this.gradients[this.permutation[BB + 1] & 255];
        
        const aaa = this.dot3D(gradAAA, x, y, z);
        const baa = this.dot3D(gradBAA, x - 1, y, z);
        const aba = this.dot3D(gradABA, x, y - 1, z);
        const bba = this.dot3D(gradBBA, x - 1, y - 1, z);
        const aab = this.dot3D(gradAAB, x, y, z - 1);
        const bab = this.dot3D(gradBAB, x - 1, y, z - 1);
        const abb = this.dot3D(gradABB, x, y - 1, z - 1);
        const bbb = this.dot3D(gradBBB, x - 1, y - 1, z - 1);
        
        const result = this.lerp(
            this.lerp(
                this.lerp(aaa, baa, u),
                this.lerp(aba, bba, u),
                v
            ),
            this.lerp(
                this.lerp(aab, bab, u),
                this.lerp(abb, bbb, u),
                v
            ),
            w
        );
        
        return result;
    }
    
    fractionalBrownianMotion(x, y, octaves = 4, persistence = 0.5, scale = 1) {
        let value = 0;
        let amplitude = 1;
        let frequency = scale;
        let maxValue = 0;
        
        for (let i = 0; i < octaves; i++) {
            value += this.noise2D(x * frequency, y * frequency) * amplitude;
            maxValue += amplitude;
            amplitude *= persistence;
            frequency *= 2;
        }
        
        return value / maxValue;
    }
    
    curlNoise(x, y, z) {
        const eps = 0.01;
        
        const n1 = this.noise3D(x, y + eps, z);
        const n2 = this.noise3D(x, y - eps, z);
        const n3 = this.noise3D(x + eps, y, z);
        const n4 = this.noise3D(x - eps, y, z);
        const n5 = this.noise3D(x, y, z + eps);
        const n6 = this.noise3D(x, y, z - eps);
        
        const curlX = (n1 - n2) / (2 * eps) - (n5 - n6) / (2 * eps);
        const curlY = (n5 - n6) / (2 * eps) - (n3 - n4) / (2 * eps);
        const curlZ = (n3 - n4) / (2 * eps) - (n1 - n2) / (2 * eps);
        
        return { x: curlX, y: curlY, z: curlZ };
    }
    
    get2D(x, y, octaves = 3, persistence = 0.5, scale = 0.01) {
        return this.fractionalBrownianMotion(x, y, octaves, persistence, scale);
    }
    
    get3D(x, y, z, octaves = 3, persistence = 0.5, scale = 0.01) {
        const curl = this.curlNoise(x * scale, y * scale, z * scale);
        
        const fbm = this.fractionalBrownianMotion(x, y, octaves, persistence, scale);
        
        return {
            x: curl.x + fbm * 0.3,
            y: curl.y + fbm * 0.3,
            z: curl.z + fbm * 0.3
        };
    }
    
    turbulence(x, y, size = 32) {
        let value = 0;
        let initialSize = size;
        
        while (size >= 1) {
            value += Math.abs(this.noise2D(x / size, y / size)) * size;
            size /= 2;
        }
        
        return value / initialSize;
    }
    
    ridge(x, y, octaves = 4, lacunarity = 2, gain = 0.5, offset = 1) {
        let frequency = 1;
        let amplitude = 0.5;
        let value = 0;
        let weight = 1;
        
        for (let i = 0; i < octaves; i++) {
            let signal = Math.abs(this.noise2D(x * frequency, y * frequency));
            signal = offset - signal;
            signal *= signal;
            signal *= weight;
            
            weight = signal * gain;
            weight = Math.max(0, Math.min(1, weight));
            
            value += signal * amplitude;
            
            frequency *= lacunarity;
            amplitude *= gain;
        }
        
        return value;
    }
    
    getFlowField(x, y, z, scale = 0.01, strength = 1) {
        const angle1 = this.noise3D(x * scale, y * scale, z * scale) * Math.PI * 2;
        const angle2 = this.noise3D(x * scale + 100, y * scale + 100, z * scale + 100) * Math.PI * 2;
        
        return {
            x: Math.cos(angle1) * strength,
            y: Math.sin(angle1) * strength,
            z: Math.cos(angle2) * strength
        };
    }
}