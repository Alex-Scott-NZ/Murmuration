import { Vector3 } from './vector3.js';

export class Bird3D {
    constructor(x, y, z, id, geometry, material, creatureType = 'bird') {
        this.id = id;
        this.creatureType = creatureType;
        this.position = new Vector3(x, y, z);
        this.velocity = new Vector3(
            (Math.random() - 0.5) * 4,
            (Math.random() - 0.5) * 4,
            (Math.random() - 0.5) * 4
        );
        this.acceleration = new Vector3(0, 0, 0);
        this.previousVelocity = this.velocity.clone(); // For banking/turn calculations
        
        // Three.js mesh - handle different geometry types
        if (creatureType === 'fish' && geometry.isGroup) {
            // Fish geometry is a group, so clone it properly
            this.mesh = geometry.clone();
            // Fish already has materials, no need to apply base material
        } else {
            // Bird geometry is simple geometry
            this.mesh = new THREE.Mesh(geometry, material.clone());
        }
        
        this.mesh.position.set(x, y, z);
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = false;
        
        // Personality traits (same as 2D)
        this.personalityTraits = {
            aggressiveness: 0.3 + Math.random() * 0.7,
            curiosity: 0.2 + Math.random() * 0.8,
            sociability: 0.4 + Math.random() * 0.6,
            energy: 0.7 + Math.random() * 0.3,
            leadership: Math.random() * 0.3,
            independence: Math.random() * 0.4,
            followTendency: 0.3 + Math.random() * 0.7
        };
        
        this.stress = 0;
        this.energy = 1;
        this.confidence = 0.5 + Math.random() * 0.5;
        this.momentum = new Vector3(0, 0, 0);
        
        this.nearNeighbors = [];
        this.mediumNeighbors = [];
        this.farNeighbors = [];
        
        this.wingPhase = Math.random() * Math.PI * 2;
        this.size = 0.8 + Math.random() * 0.4;
        
        // Social influence system
        this.behaviorState = {
            excitement: 0.5,        // 0 = calm, 1 = very excited
            groupiness: 0.5,        // How much this bird wants to group
            explorationUrge: 0.5,   // How much this bird wants to explore
            followStrength: 0.5,    // How much this bird follows others
            reactionDelay: Math.random() * 0.5 + 0.1, // 0.1-0.6 second reaction time
            lastStateChange: 0      // When this bird last changed behavior
        };
        
        // Social momentum tracking
        this.socialInfluence = {
            neighborExcitement: 0.5,
            neighborGroupiness: 0.5,
            neighborExploration: 0.5,
            influenceStrength: 0.3 + Math.random() * 0.4 // How much this bird is influenced by others
        };
        
        // Steering and turning properties (base values, modified by global params)
        this.steering = {
            baseTurnRate: (0.5 + Math.random() * 0.3) * Math.PI / 180, // 0.5-0.8 degrees per frame (30-48 deg/sec)
            personalityMultiplier: 0.8 + Math.random() * 0.4, // Individual variation (0.8-1.2)
            emergencyTurnRate: 2.0 * Math.PI / 180, // Faster turns for obstacles/boundaries
            currentTurnRate: 0 // Current turning speed
        };
        
        // Color for variation
        this.color = new THREE.Color();
        this.targetColor = new THREE.Color(1, 1, 1);
        this.updateMeshScale();
    }
    
    applyMaterialToGroup(group, material) {
        // Apply material to all meshes in the fish group
        group.traverse((child) => {
            if (child.isMesh) {
                child.material = material.clone();
            }
        });
    }
    
    findNeighbors(birds, params) {
        this.nearNeighbors = [];
        this.mediumNeighbors = [];
        this.farNeighbors = [];
        
        const visualRangeSq = params.visualRange * params.visualRange;
        const mediumRangeSq = (params.visualRange * 2) * (params.visualRange * 2);
        const farRangeSq = (params.visualRange * 3) * (params.visualRange * 3);
        
        const neighbors = [];
        
        for (let other of birds) {
            if (other === this) continue;
            
            const distSq = this.position.distanceToSquared(other.position);
            
            if (distSq < visualRangeSq) {
                neighbors.push({ bird: other, distSq });
            } else if (distSq < mediumRangeSq) {
                this.mediumNeighbors.push(other);
            } else if (distSq < farRangeSq) {
                this.farNeighbors.push(other);
            }
        }
        
        // Reduced topological rule to prevent line formation
        neighbors.sort((a, b) => a.distSq - b.distSq);
        const topologicalLimit = 4; // Reduced from 7 to break chains
        
        // Add some randomness to prevent perfect ordering
        if (neighbors.length > topologicalLimit) {
            // Take top 4, then randomly pick 1-2 from next closest
            const guaranteed = neighbors.slice(0, topologicalLimit);
            const additional = neighbors.slice(topologicalLimit, topologicalLimit + 3);
            if (additional.length > 0 && Math.random() < 0.5) {
                const randomPick = additional[Math.floor(Math.random() * additional.length)];
                guaranteed.push(randomPick);
            }
            this.nearNeighbors = guaranteed.map(n => n.bird);
        } else {
            this.nearNeighbors = neighbors.map(n => n.bird);
        }
    }
    
    updateSocialInfluence(time) {
        // Calculate average neighbor states
        if (this.nearNeighbors.length === 0) return;
        
        let avgExcitement = 0;
        let avgGroupiness = 0;
        let avgExploration = 0;
        
        for (let neighbor of this.nearNeighbors) {
            avgExcitement += neighbor.behaviorState.excitement;
            avgGroupiness += neighbor.behaviorState.groupiness;
            avgExploration += neighbor.behaviorState.explorationUrge;
        }
        
        const count = this.nearNeighbors.length;
        avgExcitement /= count;
        avgGroupiness /= count;
        avgExploration /= count;
        
        // Update social influence (smoothly)
        const smoothing = 0.02; // How quickly birds adopt neighbor behaviors
        this.socialInfluence.neighborExcitement += (avgExcitement - this.socialInfluence.neighborExcitement) * smoothing;
        this.socialInfluence.neighborGroupiness += (avgGroupiness - this.socialInfluence.neighborGroupiness) * smoothing;
        this.socialInfluence.neighborExploration += (avgExploration - this.socialInfluence.neighborExploration) * smoothing;
        
        // Check if enough time has passed for this bird to react
        const timeSinceLastChange = time - this.behaviorState.lastStateChange;
        const reactionTime = this.behaviorState.reactionDelay * 1000; // Convert to milliseconds
        
        if (timeSinceLastChange > reactionTime) {
            // Apply social influence to own behavior with reaction delay
            const influenceRate = this.socialInfluence.influenceStrength * 0.01;
            
            // Social momentum: stronger influence when more neighbors are doing the same thing
            const momentumMultiplier = Math.min(2.0, 1.0 + (count / 10.0));
            const adjustedInfluence = influenceRate * momentumMultiplier;
            
            // Update behavior states with social influence
            this.behaviorState.excitement += (this.socialInfluence.neighborExcitement - this.behaviorState.excitement) * adjustedInfluence;
            this.behaviorState.groupiness += (this.socialInfluence.neighborGroupiness - this.behaviorState.groupiness) * adjustedInfluence;
            this.behaviorState.explorationUrge += (this.socialInfluence.neighborExploration - this.behaviorState.explorationUrge) * adjustedInfluence;
            
            // Clamp values
            this.behaviorState.excitement = Math.max(0, Math.min(1, this.behaviorState.excitement));
            this.behaviorState.groupiness = Math.max(0, Math.min(1, this.behaviorState.groupiness));
            this.behaviorState.explorationUrge = Math.max(0, Math.min(1, this.behaviorState.explorationUrge));
            
            // Update last change time
            this.behaviorState.lastStateChange = time;
        }
    }
    
    calculateSeparation(params) {
        const force = new Vector3(0, 0, 0);
        const effectiveRange = params.protectedRange * (1.1 - params.groupTension * 0.3);
        const protectedRangeSq = effectiveRange * effectiveRange;
        
        for (let neighbor of this.nearNeighbors) {
            const distSq = this.position.distanceToSquared(neighbor.position);
            
            if (distSq < protectedRangeSq && distSq > 0) {
                const diff = this.position.clone().sub(neighbor.position);
                const dist = Math.sqrt(distSq);
                diff.divideScalar(dist * dist);
                force.add(diff);
                
                this.stress = Math.min(1, this.stress + 0.01);
            }
        }
        
        return force.multiplyScalar(params.separation * this.personalityTraits.aggressiveness);
    }
    
    calculateAlignment(params) {
        if (this.nearNeighbors.length === 0) return new Vector3(0, 0, 0);
        
        const avgVelocity = new Vector3(0, 0, 0);
        let weightSum = 0;
        
        for (let neighbor of this.nearNeighbors) {
            const weight = 1 + neighbor.confidence + (neighbor.personalityTraits.leadership || 0);
            avgVelocity.add(neighbor.velocity.clone().multiplyScalar(weight));
            weightSum += weight;
        }
        
        if (weightSum > 0) {
            avgVelocity.divideScalar(weightSum);
        }
        
        avgVelocity.sub(this.velocity);
        
        // Apply social influence to alignment
        const baseAlignment = params.alignment * 
            (this.personalityTraits.sociability + this.personalityTraits.followTendency) * 
            (1 - this.personalityTraits.independence * 0.5);
        
        // Individual behavior state affects alignment strength
        const socialModifier = 0.5 + (this.behaviorState.followStrength * 0.5);
        const alignmentStrength = baseAlignment * socialModifier;
        
        return avgVelocity.multiplyScalar(alignmentStrength);
    }
    
    calculateCohesion(params) {
        if (this.nearNeighbors.length === 0) return new Vector3(0, 0, 0);
        
        const centerOfMass = new Vector3(0, 0, 0);
        
        for (let neighbor of this.nearNeighbors) {
            centerOfMass.add(neighbor.position);
        }
        
        centerOfMass.divideScalar(this.nearNeighbors.length);
        
        const force = centerOfMass.sub(this.position);
        
        if (this.mediumNeighbors.length > 0) {
            const mediumCenter = new Vector3(0, 0, 0);
            for (let neighbor of this.mediumNeighbors) {
                mediumCenter.add(neighbor.position);
            }
            mediumCenter.divideScalar(this.mediumNeighbors.length);
            mediumCenter.sub(this.position);
            force.add(mediumCenter.multiplyScalar(0.3 * params.groupTension));
        }
        
        // Apply social influence to cohesion
        const baseCohesion = params.cohesion * this.personalityTraits.sociability * params.groupTension;
        
        // Individual behavior state affects grouping desire
        const groupModifier = 0.5 + (this.behaviorState.groupiness * 0.5);
        const cohesionStrength = baseCohesion * groupModifier;
        
        return force.multiplyScalar(cohesionStrength);
    }
    
    applyNoise(noise, params, time) {
        // 3D noise for more organic movement
        // Fixed: Perlin noise returns -1 to 1, not 0 to 1
        const noiseForce = {
            x: noise.noise3D(
                this.position.x * 0.005,
                this.position.y * 0.005,
                time * 0.001
            ),
            y: noise.noise3D(
                this.position.x * 0.005 + 100,
                this.position.y * 0.005 + 100,
                time * 0.001 + 100
            ),
            z: noise.noise3D(
                this.position.x * 0.005 + 200,
                this.position.z * 0.005 + 200,
                time * 0.001 + 200
            )
        };
        
        // Fixed: Reduce compound personality effects that cause excessive noise
        const personalityInfluence = Math.min(1.2, 
            0.5 + (this.personalityTraits.curiosity * 0.3) + 
            (this.personalityTraits.independence * 0.2) + 
            (this.personalityTraits.leadership * 0.2)
        );
        
        // Apply social influence to exploration/noise
        const baseExploration = params.noiseIntensity * personalityInfluence;
        
        // Individual behavior state affects exploration urge
        const explorationModifier = 0.3 + (this.behaviorState.explorationUrge * 0.7);
        const explorationStrength = baseExploration * explorationModifier;
        
        const finalNoise = new Vector3(
            noiseForce.x * explorationStrength,
            noiseForce.y * explorationStrength,
            noiseForce.z * explorationStrength
        );
        
        // Debug noise for first few birds - focus on bias detection
        if (this.id < 3 && params.frameCount && params.frameCount % 60 === 0 && params.noiseIntensity > 0) {
            const rawNoiseAvg = (noiseForce.x + noiseForce.y + noiseForce.z) / 3;
            console.log(`🌪️ Bird ${this.id} @ (${this.position.x.toFixed(0)}, ${this.position.y.toFixed(0)}, ${this.position.z.toFixed(0)})`);
            console.log(`   Raw noise: (${noiseForce.x.toFixed(3)}, ${noiseForce.y.toFixed(3)}, ${noiseForce.z.toFixed(3)}) avg=${rawNoiseAvg.toFixed(3)}`);
            console.log(`   Final noise: (${finalNoise.x.toFixed(3)}, ${finalNoise.y.toFixed(3)}, ${finalNoise.z.toFixed(3)}) intensity=${params.noiseIntensity}`);
        }
        
        return finalNoise;
    }
    
    boundPosition(bounds, params) {
        const force = new Vector3(0, 0, 0);
        const margin = 30;       // Much smaller margin so birds reach visible edges
        const turnFactor = 1.5;  // Gentler containment force
        
        // Use box boundaries like 2D version, but in 3D
        const halfWidth = bounds.width / 2;
        const halfHeight = bounds.height / 2;
        const halfDepth = bounds.depth / 2;
        
        // Boundary debugging for a few birds
        let boundaryHit = false;
        
        // Corrected boundary enforcement - push AWAY from edges
        if (this.position.x < -halfWidth + margin) {
            const distanceFromEdge = this.position.x - (-halfWidth);  // Distance from left edge (positive = inside)
            const distanceIntoMargin = margin - distanceFromEdge;     // How far into the margin zone
            const intensity = Math.max(0, Math.min(1, distanceIntoMargin / margin));
            const forceX = turnFactor * intensity;
            force.x += forceX;  // Push right (positive X)
            boundaryHit = true;
        } else if (this.position.x > halfWidth - margin) {
            const distanceFromEdge = halfWidth - this.position.x;     // Distance from right edge (positive = inside)
            const distanceIntoMargin = margin - distanceFromEdge;     // How far into the margin zone
            const intensity = Math.max(0, Math.min(1, distanceIntoMargin / margin));
            const forceX = turnFactor * intensity;
            force.x -= forceX;  // Push left (negative X)
            boundaryHit = true;
        }
        
        if (this.position.y < -halfHeight + margin) {
            const distanceFromEdge = this.position.y - (-halfHeight);  // Distance from bottom edge
            const distanceIntoMargin = margin - distanceFromEdge;      // How far into the margin zone
            const intensity = Math.max(0, Math.min(1, distanceIntoMargin / margin));
            force.y += turnFactor * intensity;  // Push up (positive Y)
            boundaryHit = true;
        } else if (this.position.y > halfHeight - margin) {
            const distanceFromEdge = halfHeight - this.position.y;     // Distance from top edge
            const distanceIntoMargin = margin - distanceFromEdge;      // How far into the margin zone
            const intensity = Math.max(0, Math.min(1, distanceIntoMargin / margin));
            force.y -= turnFactor * intensity;  // Push down (negative Y)
            boundaryHit = true;
        }
        
        if (this.position.z < -halfDepth + margin) {
            const distanceFromEdge = this.position.z - (-halfDepth);   // Distance from back edge
            const distanceIntoMargin = margin - distanceFromEdge;      // How far into the margin zone
            const intensity = Math.max(0, Math.min(1, distanceIntoMargin / margin));
            force.z += turnFactor * intensity;  // Push forward (positive Z)
            boundaryHit = true;
        } else if (this.position.z > halfDepth - margin) {
            const distanceFromEdge = halfDepth - this.position.z;      // Distance from front edge
            const distanceIntoMargin = margin - distanceFromEdge;      // How far into the margin zone
            const intensity = Math.max(0, Math.min(1, distanceIntoMargin / margin));
            force.z -= turnFactor * intensity;  // Push back (negative Z)
            boundaryHit = true;
        }
        
        // Debug boundary hits for first few birds
        if (this.id < 3 && boundaryHit && params.frameCount && params.frameCount % 30 === 0) {
            console.log(`🟨 Bird ${this.id} boundary hit @ (${this.position.x.toFixed(0)}, ${this.position.y.toFixed(0)}, ${this.position.z.toFixed(0)}) - box is ${bounds.width}×${bounds.height}×${bounds.depth}, margin=${margin}`);
        }
        
        // Hard boundary - teleport back if completely outside (with smaller buffer)
        const teleportBuffer = 50; // Reduced from 100
        if (Math.abs(this.position.x) > halfWidth + teleportBuffer) {
            this.position.x = Math.sign(this.position.x) * (halfWidth - 10);
            this.velocity.x *= -0.8;
            if (this.id < 3) console.log(`⚡ Bird ${this.id} teleported from X boundary`);
        }
        if (Math.abs(this.position.y) > halfHeight + teleportBuffer) {
            this.position.y = Math.sign(this.position.y) * (halfHeight - 10);
            this.velocity.y *= -0.8;
            if (this.id < 3) console.log(`⚡ Bird ${this.id} teleported from Y boundary`);
        }
        if (Math.abs(this.position.z) > halfDepth + teleportBuffer) {
            this.position.z = Math.sign(this.position.z) * (halfDepth - 10);
            this.velocity.z *= -0.8;
            if (this.id < 3) console.log(`⚡ Bird ${this.id} teleported from Z boundary`);
        }
        
        return force;
    }
    
    centerAttraction(params, bounds, groupAssignments, groupCenters) {
        if (params.centerAttraction <= 0) return new Vector3(0, 0, 0);
        
        // Get assigned group center for this bird
        const groupIndex = groupAssignments[this.id] || 0;
        const centerPoint = groupCenters[groupIndex] || new Vector3(0, 0, 0);
        
        // Calculate distance from assigned group center
        const distanceVector = centerPoint.clone().sub(this.position);
        const distance = distanceVector.length();
        
        if (distance < 10) return new Vector3(0, 0, 0); // Too close, no attraction
        
        // Distance-based attraction (stronger when farther away)
        const maxDistance = Math.max(bounds.width, bounds.height, bounds.depth) / 2;
        const normalizedDistance = Math.min(distance / maxDistance, 1);
        
        // Magnetism effect - stronger for certain personality types
        const magnetism = params.centerMagnetism || 1.0;
        const personalityAttraction = 0.7 + (this.personalityTraits.sociability * 0.3);
        
        // Calculate attractive force
        const forceStrength = params.centerAttraction * 
                             normalizedDistance * 
                             magnetism * 
                             personalityAttraction;
        
        // Apply force toward center
        distanceVector.setLength(forceStrength);
        
        // Debug logging for first few birds
        if (this.id < 3 && params.frameCount && params.frameCount % 60 === 0) {
            console.log(`🧲 Bird ${this.id} → Group ${groupIndex} @ (${centerPoint.x.toFixed(0)}, ${centerPoint.y.toFixed(0)}, ${centerPoint.z.toFixed(0)}), dist: ${distance.toFixed(0)}, force: ${forceStrength.toFixed(3)}`);
        }
        
        return distanceVector;
    }
    
    calculateDesiredVelocity(separation, alignment, cohesion, noiseForce, boundingForce, centerForce, params) {
        // Combine all forces to get desired direction (but don't apply immediately)
        const totalForce = new Vector3(0, 0, 0);
        totalForce.add(separation);
        totalForce.add(alignment);
        totalForce.add(cohesion);
        totalForce.add(noiseForce);
        totalForce.add(boundingForce);
        totalForce.add(centerForce);
        
        // Calculate desired velocity direction
        const currentSpeed = this.velocity.length();
        const desiredDirection = this.velocity.clone().add(totalForce);
        
        // Maintain reasonable speed
        const maxSpeed = params.maxSpeed * params.speedMultiplier * this.personalityTraits.energy;
        const minSpeed = params.minSpeed * params.speedMultiplier;
        const targetSpeed = Math.max(minSpeed, Math.min(maxSpeed, currentSpeed + totalForce.length() * 0.1));
        
        if (desiredDirection.length() > 0) {
            desiredDirection.normalize().multiplyScalar(targetSpeed);
        } else {
            // If no forces, maintain current direction
            desiredDirection.copy(this.velocity);
        }
        
        return desiredDirection;
    }
    
    applySmoothSteering(desiredVelocity, params) {
        if (desiredVelocity.length() === 0) return;
        
        const currentVel = this.velocity.clone();
        const desiredVel = desiredVelocity.clone();
        
        // Calculate the angle difference between current and desired direction
        const currentDir = currentVel.clone().normalize();
        const desiredDir = desiredVel.clone().normalize();
        
        // Calculate turn angle needed
        const dot = Math.max(-1, Math.min(1, currentDir.dot(desiredDir)));
        const angleRequired = Math.acos(dot);
        
        // Determine appropriate turn rate based on situation and global settings
        let turnRate = this.steering.baseTurnRate * 
                      this.steering.personalityMultiplier * 
                      params.maxTurnRate;
        
        // Emergency situations require faster turns
        if (Math.abs(this.position.x) > params.bounds?.width * 0.4 || 
            Math.abs(this.position.y) > params.bounds?.height * 0.4 || 
            Math.abs(this.position.z) > params.bounds?.depth * 0.4) {
            turnRate = this.steering.emergencyTurnRate;
        }
        
        // Excitement increases turn rate
        const excitementMultiplier = 1.0 + (this.behaviorState.excitement * 0.5);
        turnRate *= excitementMultiplier;
        
        // If the required turn is small, apply it immediately
        if (angleRequired < turnRate) {
            this.velocity.copy(desiredVel);
        } else {
            // Large turn - apply gradually using spherical interpolation (slerp)
            const t = turnRate / angleRequired;
            
            // Slerp between current and desired direction
            const newDirection = this.slerpVectors(currentDir, desiredDir, t);
            
            // Maintain speed while changing direction
            const currentSpeed = currentVel.length();
            const desiredSpeed = desiredVel.length();
            const newSpeed = currentSpeed + (desiredSpeed - currentSpeed) * 0.1; // Gradual speed changes too
            
            this.velocity.copy(newDirection.multiplyScalar(newSpeed));
        }
        
        // Apply velocity smoothing to prevent jitter (use global smoothing parameter)
        const smoothing = params.steeringSmoothing || 0.95;
        this.velocity.multiplyScalar(smoothing);
        this.velocity.add(currentVel.multiplyScalar(1 - smoothing));
    }
    
    slerpVectors(from, to, t) {
        // Spherical linear interpolation between two unit vectors
        const dot = Math.max(-1, Math.min(1, from.dot(to)));
        
        if (dot > 0.9995) {
            // Vectors are very close, use linear interpolation
            const result = from.clone().multiplyScalar(1 - t).add(to.clone().multiplyScalar(t));
            return result.normalize();
        }
        
        const theta = Math.acos(dot);
        const sinTheta = Math.sin(theta);
        
        if (sinTheta === 0) return from.clone();
        
        const a = Math.sin((1 - t) * theta) / sinTheta;
        const b = Math.sin(t * theta) / sinTheta;
        
        return from.clone().multiplyScalar(a).add(to.clone().multiplyScalar(b));
    }
    
    update(params, noise, time, bounds) {
        this.acceleration = new Vector3(0, 0, 0);
        
        // Update social influence from neighbors (with delays and momentum)
        this.updateSocialInfluence(time);
        
        // Calculate all forces (matching 2D version structure)
        const separation = this.calculateSeparation(params);
        const alignment = this.calculateAlignment(params);
        const cohesion = this.calculateCohesion(params);
        const noiseForce = this.applyNoise(noise, params, time);
        const boundingForce = this.boundPosition(bounds, params);
        const centerForce = this.centerAttraction(params, bounds, params.groupAssignments, params.groupCenters);
        
        // Enhanced force debugging
        if (this.id === 0 && params.frameCount && params.frameCount % 60 === 0) {
            const totalForce = new Vector3(0,0,0);
            totalForce.add(separation).add(alignment).add(cohesion).add(noiseForce).add(boundingForce).add(centerForce);
            
            console.log(`\n📊 Bird 0 FORCE ANALYSIS @ Frame ${params.frameCount}:`);
            console.log(`   Position: (${this.position.x.toFixed(1)}, ${this.position.y.toFixed(1)}, ${this.position.z.toFixed(1)})`);
            console.log(`   🔴 Separation: (${separation.x.toFixed(2)}, ${separation.y.toFixed(2)}, ${separation.z.toFixed(2)}) mag=${separation.length().toFixed(2)}`);
            console.log(`   🟢 Alignment:  (${alignment.x.toFixed(2)}, ${alignment.y.toFixed(2)}, ${alignment.z.toFixed(2)}) mag=${alignment.length().toFixed(2)}`);
            console.log(`   🔵 Cohesion:   (${cohesion.x.toFixed(2)}, ${cohesion.y.toFixed(2)}, ${cohesion.z.toFixed(2)}) mag=${cohesion.length().toFixed(2)}`);
            console.log(`   🌪️ Noise:      (${noiseForce.x.toFixed(2)}, ${noiseForce.y.toFixed(2)}, ${noiseForce.z.toFixed(2)}) mag=${noiseForce.length().toFixed(2)}`);
            console.log(`   🧲 Center:     (${centerForce.x.toFixed(2)}, ${centerForce.y.toFixed(2)}, ${centerForce.z.toFixed(2)}) mag=${centerForce.length().toFixed(2)}`);
            console.log(`   🟨 Boundary:   (${boundingForce.x.toFixed(2)}, ${boundingForce.y.toFixed(2)}, ${boundingForce.z.toFixed(2)}) mag=${boundingForce.length().toFixed(2)}`);
            console.log(`   ⚡ TOTAL:      (${totalForce.x.toFixed(2)}, ${totalForce.y.toFixed(2)}, ${totalForce.z.toFixed(2)}) mag=${totalForce.length().toFixed(2)}`);
            
            // Compare noise vs center attraction dominance
            const noiseStrength = noiseForce.length();
            const centerStrength = centerForce.length();
            if (noiseStrength > 0 && centerStrength > 0) {
                const ratio = noiseStrength / centerStrength;
                console.log(`   🎯 Noise/Center ratio: ${ratio.toFixed(2)} ${ratio > 2 ? '(NOISE DOMINATES)' : ratio < 0.5 ? '(CENTER DOMINATES)' : '(BALANCED)'}`);
            }
        }
        
        // Calculate desired velocity from all forces (but don't apply directly)
        const desiredVelocity = this.calculateDesiredVelocity(
            separation, alignment, cohesion, noiseForce, boundingForce, centerForce, params
        );
        
        // Apply smooth steering toward desired velocity
        this.applySmoothSteering(desiredVelocity, { bounds: bounds, ...params });
        
        // Check for actual NaN in velocity (only log bird 0)
        if (!isFinite(this.velocity.x) || !isFinite(this.velocity.y) || !isFinite(this.velocity.z)) {
            if (this.id === 0) {
                console.log(`Bird 0 has invalid velocity:`, this.velocity);
            }
            this.velocity.set(
                (Math.random() - 0.5) * 2,
                (Math.random() - 0.5) * 2,
                (Math.random() - 0.5) * 2
            );
        }
        
        // Final speed validation (but steering system should handle this)
        const speed = this.velocity.length();
        const maxSpeed = params.maxSpeed * params.speedMultiplier * this.personalityTraits.energy;
        const minSpeed = params.minSpeed * params.speedMultiplier;
        
        if (speed > maxSpeed * 1.2) { // Allow some overshoot for natural movement
            this.velocity.setLength(maxSpeed);
        } else if (speed < minSpeed * 0.8) {
            this.velocity.setLength(minSpeed);
        }
        
        // Update position
        this.position.add(this.velocity);
        
        // Update Three.js mesh
        this.updateMesh(params);
        
        // Update internal states
        this.stress *= 0.98;
        this.energy = Math.min(1, this.energy + 0.001);
        this.confidence *= 0.999;
        this.wingPhase += speed * 0.3;
    }
    
    updateMesh(params) {
        // Update position
        this.mesh.position.set(this.position.x, this.position.y, this.position.z);
        
        // Point in direction of movement
        if (this.velocity.length() > 0.1) {
            const direction = this.velocity.clone().normalize();
            this.mesh.lookAt(
                this.position.x + direction.x,
                this.position.y + direction.y,
                this.position.z + direction.z
            );
        }
        
        // Calculate banking angle from velocity change for realistic turns
        if (this.previousVelocity) {
            const velocityChange = this.velocity.clone().sub(this.previousVelocity);
            const turnIntensity = velocityChange.length();
            
            // Calculate banking angle (birds bank when turning)
            const bankAngle = Math.min(Math.PI / 6, turnIntensity * 2); // Max 30 degree bank
            
            // Apply banking rotation around the forward axis
            if (turnIntensity > 0.01) {
                const cross = this.previousVelocity.clone().cross(this.velocity);
                const bankDirection = cross.y > 0 ? 1 : -1; // Bank left or right
                this.mesh.rotation.z = bankAngle * bankDirection * 0.1; // Subtle banking
            } else {
                // Gradually return to level flight
                this.mesh.rotation.z *= 0.9;
            }
        }
        this.previousVelocity = this.velocity.clone();
        
        // Wing animation through scaling (faster when excited/turning)
        const excitementFactor = 1 + this.behaviorState.excitement * 0.5;
        this.wingPhase += this.velocity.length() * 0.3 * excitementFactor;
        const wingSpread = Math.sin(this.wingPhase) * 0.3 + 1;
        this.mesh.scale.x = this.size * wingSpread;
        this.mesh.scale.y = this.size * 0.7;
        this.mesh.scale.z = this.size * (1 + this.stress * 0.2);
        
        // Update color based on stress/state
        this.updateColor(params.colorScheme);
        
        // Apply color to mesh(es)
        if (this.creatureType === 'fish') {
            // Apply color to all parts of the fish
            this.mesh.traverse((child) => {
                if (child.isMesh && child.material) {
                    child.material.color = this.color;
                }
            });
        } else {
            // Simple mesh for birds
            this.mesh.material.color = this.color;
        }
    }
    
    updateColor(scheme) {
        // Fish get different color schemes than birds
        if (this.creatureType === 'fish') {
            switch(scheme) {
                case 'tropical':
                    // Bright tropical fish colors
                    const fishHue = (this.id * 0.618034) % 1; // Golden ratio for good distribution
                    this.targetColor.setHSL(
                        fishHue,
                        0.8 + this.stress * 0.2,
                        0.5 + this.energy * 0.3
                    );
                    break;
                case 'ocean':
                    // Ocean blues and greens
                    this.targetColor.setRGB(
                        0.1 + this.stress * 0.3,
                        0.4 + this.energy * 0.4,
                        0.7 + this.stress * 0.3
                    );
                    break;
                case 'coral':
                    // Coral reef colors - oranges, reds, yellows
                    this.targetColor.setRGB(
                        0.8 + this.stress * 0.2,
                        0.4 + this.energy * 0.4,
                        0.2 + this.stress * 0.3
                    );
                    break;
                default:
                    // Default fish - silver with iridescent hints
                    this.targetColor.setRGB(
                        0.7 + Math.sin(this.wingPhase * 0.1) * 0.2,
                        0.8 + Math.sin(this.wingPhase * 0.1 + 1) * 0.1,
                        0.9 + Math.sin(this.wingPhase * 0.1 + 2) * 0.1
                    );
            }
        } else {
            // Original bird color schemes
            switch(scheme) {
                case 'sunset':
                    this.targetColor.setRGB(
                        1,
                        0.6 - this.stress * 0.4,
                        0.2 + this.stress * 0.2
                    );
                    break;
                case 'thermal':
                    this.targetColor.setRGB(
                        1 * (1 - this.stress),
                        1 * (0.5 - Math.abs(this.stress - 0.5)),
                        1 * this.stress
                    );
                    break;
                case 'ocean':
                    this.targetColor.setRGB(
                        0.2 + this.stress * 0.2,
                        0.6 + this.stress * 0.2,
                        0.8 + this.stress * 0.2
                    );
                    break;
                default:
                    this.targetColor.setRGB(1, 1, 1);
            }
        }
        
        // Smooth color transition
        this.color.r += (this.targetColor.r - this.color.r) * 0.1;
        this.color.g += (this.targetColor.g - this.color.g) * 0.1;
        this.color.b += (this.targetColor.b - this.color.b) * 0.1;
    }
    
    updateMeshScale() {
        this.mesh.scale.set(this.size, this.size * 0.7, this.size);
    }
}