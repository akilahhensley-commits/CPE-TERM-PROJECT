// ALL IMPORTS AT THE TOP - ONLY ONCE
import { Component, MeshComponent, Property, TextComponent } from '@wonderlandengine/api';
import { CursorTarget } from '@wonderlandengine/components';
import { AudioSource } from '@wonderlandengine/spatial-audio';

// Existing haptic feedback function
export function hapticFeedback(object, strength, duration) {
    const input = object.getComponent('input');
    if (input && input.xrInputSource) {
        const gamepad = input.xrInputSource.gamepad;
        if (gamepad && gamepad.hapticActuators)
            gamepad.hapticActuators[0].pulse(strength, duration);
    }
}

/**
 * Music Note Game Component
 * Handles the game logic for asking users to click specific notes
 * Repeats the same note if user clicks incorrectly
 */
export class MusicNoteGame extends Component {
    static TypeName = 'music-note-game';

    static Properties = {
        // Array of note names corresponding to your clickable notes
        noteNames: Property.string('C,D,E,F,G,A,B'),
        // UI Text object to display instructions
        instructionText: Property.object(),
        // UI Text object to display feedback
        feedbackText: Property.object(),
        // Time to show feedback before next round (seconds)
        feedbackDuration: Property.float(1.5)
    };

    start() {
        this.notes = this.noteNames.split(',').map(n => n.trim());
        this.currentTargetNote = null;
        this.isWaitingForInput = false;
        this.feedbackTimer = 0;

        // Start the first round
        this.startNewRound();
    }

    /**
     * Start a new round by selecting a random note
     */
    startNewRound() {
        // Pick a random note
        const randomIndex = Math.floor(Math.random() * this.notes.length);
        this.currentTargetNote = this.notes[randomIndex];

        // Update instruction text
        if (this.instructionText) {
            const textComp = this.instructionText.getComponent(TextComponent);
            if (textComp) {
                textComp.text = `Click the note: ${this.currentTargetNote}`;
            }
        }

        // Clear feedback text
        if (this.feedbackText) {
            const textComp = this.feedbackText.getComponent(TextComponent);
            if (textComp) {
                textComp.text = '';
            }
        }

        this.isWaitingForInput = true;
        this.feedbackTimer = 0;
    }

    /**
     * Repeat the current round (keeps the same target note)
     */
    repeatCurrentRound() {
        // Keep the same target note, just show the instruction again
        if (this.instructionText) {
            const textComp = this.instructionText.getComponent(TextComponent);
            if (textComp) {
                textComp.text = `Click the note: ${this.currentTargetNote}`;
            }
        }

        // Clear feedback text
        if (this.feedbackText) {
            const textComp = this.feedbackText.getComponent(TextComponent);
            if (textComp) {
                textComp.text = '';
            }
        }

        this.isWaitingForInput = true;
        this.feedbackTimer = 0;
    }

    /**
     * Call this method from your note click handler
     * @param {string} clickedNote - The name of the note that was clicked
     */
    onNoteClicked(clickedNote) {
        if (!this.isWaitingForInput) return;

        this.isWaitingForInput = false;

        if (clickedNote === this.currentTargetNote) {
            this.showFeedback('Good job!', true);
        } else {
            this.showFeedback('Try again!', false);
        }
    }

    /**
     * Display feedback message
     * @param {string} message - The feedback message
     * @param {boolean} isCorrect - Whether the answer was correct
     */
    showFeedback(message, isCorrect) {
        if (this.feedbackText) {
            const textComp = this.feedbackText.getComponent(TextComponent);
            if (textComp) {
                textComp.text = message;
            }
        }

        // Store whether answer was correct
        this.wasCorrect = isCorrect;

        // Start timer to show next round
        this.feedbackTimer = this.feedbackDuration;
    }

    update(dt) {
        // Handle feedback timer
        if (this.feedbackTimer > 0) {
            this.feedbackTimer -= dt;

            if (this.feedbackTimer <= 0) {
                // If answer was correct, move to new round
                // If answer was incorrect, repeat the same note
                if (this.wasCorrect) {
                    this.startNewRound();
                } else {
                    this.repeatCurrentRound();
                }
            }
        }
    }
}

/**
 * Modified SteelpanNoteComponent with game integration
 */
export class SteelpanNoteComponent extends Component {
    static TypeName = 'steelpan-note';

    static Properties = {
        noteMeshObject: Property.object(),
        hoverMaterial: Property.material(),
        noteAudio: Property.string('sounds/NoteA.mp3'),
        noteName: Property.string('A'),
        // NEW: Optional reference to the game manager
        gameManager: Property.object(),
    };

    static onRegister(engine) {
        engine.registerComponent(AudioSource);
        engine.registerComponent(CursorTarget);
    }

    start() {
        this.mesh = this.noteMeshObject.getComponent(MeshComponent);
        this.defaultMaterial = this.mesh.material;
        this.target =
            this.object.getComponent(CursorTarget) ||
            this.object.addComponent(CursorTarget);
        this.soundNote = this.object.addComponent(AudioSource, {
            src: this.noteAudio,
            hrtf: true,
            spatial: true,
            autoplay: false,
        });
        console.log(`Steelpan note "${this.noteName}" ready`);
    }

    onActivate() {
        this.target.onHover.add(this.onHover);
        this.target.onUnhover.add(this.onUnhover);
        this.target.onDown.add(this.onDown);
    }

    onDeactivate() {
        this.target.onHover.remove(this.onHover);
        this.target.onUnhover.remove(this.onUnhover);
        this.target.onDown.remove(this.onDown);
    }

    onHover = (_, cursor) => {
        this.mesh.material = this.hoverMaterial;
        hapticFeedback(cursor.object, 0.4, 40);
    };

    onUnhover = (_, cursor) => {
        this.mesh.material = this.defaultMaterial;
        hapticFeedback(cursor.object, 0.2, 30);
    };

    onDown = (_, cursor) => {
        // ALWAYS play the sound and haptic feedback
        this.soundNote.play();
        hapticFeedback(cursor.object, 0.9, 30);
        console.log(`Played note: ${this.noteName}`);

        // NEW: Notify the game manager if one is assigned
        if (this.gameManager) {
            const game = this.gameManager.getComponent('music-note-game');
            if (game) {
                game.onNoteClicked(this.noteName);
            }
        }
    };
}