# if you dont use pipenv uncomment the following:
from dotenv import load_dotenv
load_dotenv()

#VoiceBot UI with Gradio
import os
import gradio as gr
import time

from brain_of_the_doctor import encode_image, analyze_image_with_query
from voice_of_the_patient import record_audio, transcribe_with_groq
from voice_of_the_doctor import text_to_speech_with_gtts, text_to_speech_with_elevenlabs

system_prompt="""You have to act as a professional doctor, i know you are not but this is for learning purpose. 
            What's in this image?. Do you find anything wrong with it medically? 
            If you make a differential, suggest some remedies for them. Donot add any numbers or special characters in 
            your response. Your response should be in one long paragraph. Also always answer as if you are answering to a real person.
            Donot say 'In the image I see' but say 'With what I see, I think you have ....'
            Dont respond as an AI model in markdown, your answer should mimic that of an actual doctor not an AI bot, 
            Keep your answer concise (max 2 sentences). No preamble, start your answer right away please"""


def process_inputs(audio_filepath, image_filepath):
    if not audio_filepath:
        return "No audio recorded.", "Please provide audio input.", None

    speech_to_text_output = transcribe_with_groq(GROQ_API_KEY=os.environ.get("GROQ_API_KEY"), 
                                                 audio_filepath=audio_filepath,
                                                 stt_model="whisper-large-v3")

    # Handle the image input
    if image_filepath:
        doctor_response = analyze_image_with_query(query=system_prompt+speech_to_text_output, encoded_image=encode_image(image_filepath), model="meta-llama/llama-4-scout-17b-16e-instruct")
    else:
        doctor_response = "No image provided for me to analyze"

    voice_of_doctor = text_to_speech_with_elevenlabs(input_text=doctor_response, output_filepath="final.mp3") 

    return speech_to_text_output, doctor_response, voice_of_doctor

# --- Custom CSS for Themes ---
custom_css = """
/* Default / Medical Blue Theme */
.gradio-container.theme-medical {
    background-color: #f0f4f8 !important;
    font-family: 'Roboto', sans-serif;
}
.theme-medical .prose {
    font-size: 1.1rem;
}
.theme-medical h1 {
    color: #0077b6;
    font-weight: 700;
}
.theme-medical .block {
    background: #ffffff;
    border-radius: 12px;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
    border: 1px solid #e2e8f0;
}
.theme-medical button.primary {
    background-color: #0077b6 !important;
    color: white !important;
}

/* Dark Pulse Theme */
.gradio-container.theme-dark {
    background-color: #1a202c !important;
    color: #e2e8f0;
}
.theme-dark .block {
    background-color: #2d3748;
    border: 1px solid #4a5568;
    box-shadow: 0 4px 6px rgba(0,0,0,0.3);
}
.theme-dark h1 {
    color: #63b3ed;
}
.theme-dark button.primary {
    background-color: #4299e1 !important;
}
.theme-dark .label-wrap span {
    color: #cbd5e0;
}

/* Clean White Theme */
.gradio-container.theme-white {
    background-color: #ffffff !important;
}
.theme-white .block {
    background: #fafafa;
    border: none;
    box-shadow: none;
    border-bottom: 2px solid #eee;
}
.theme-white h1 {
    color: #333;
}

/* Futuristic AI (User Requested) */
.gradio-container.theme-future {
    background-color: #050510 !important; /* Deep dark background */
    color: #e0e0e0;
    font-family: 'Inter', sans-serif;
}
.theme-future .block {
    background: rgba(25, 25, 40, 0.7); /* Glassmorphismish */
    border: 1px solid rgba(120, 50, 255, 0.3);
    backdrop-filter: blur(10px);
    border-radius: 16px;
    box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.37);
}
.theme-future h1 {
    background: linear-gradient(90deg, #ff00cc, #333399);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    font-weight: 800;
}
.theme-future button.primary {
    background: linear-gradient(90deg, #da22ff, #9733ee) !important;
    border: none !important;
    color: white !important;
    box-shadow: 0 4px 15px rgba(218, 34, 255, 0.4);
}
.theme-future .label-wrap span {
    color: #d1d5db;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    font-size: 0.85rem;
}
"""

# --- JS for Theme Switching ---
js_func = """
function refresh() {
    const url = new URL(window.location);
    if (url.searchParams.get('__theme') !== 'dark') {
        url.searchParams.set('__theme', 'dark');
        window.location.href = url.href;
    }
}

function set_theme(theme_name) {
    const container = document.querySelector('.gradio-container');
    container.classList.remove('theme-medical', 'theme-dark', 'theme-white', 'theme-future');
    
    if (theme_name === 'Medical Blue') {
        container.classList.add('theme-medical');
    } else if (theme_name === 'Dark Pulse') {
        container.classList.add('theme-dark');
    } else if (theme_name === 'Clean White') {
        container.classList.add('theme-white');
    } else if (theme_name === 'Futuristic AI') {
        container.classList.add('theme-future');
    }
}
"""

with gr.Blocks(title="AI Powered Medical Assistant", css=custom_css, theme=gr.themes.Soft()) as demo:
    # Initialize with default theme class using a hidden component to trigger JS on load
    
    with gr.Row():
        with gr.Column(scale=4):
            gr.Markdown("# 🏥 AI Powered Medical Assistant")
        with gr.Column(scale=1):
            theme_dropdown = gr.Dropdown(
                choices=["Medical Blue", "Dark Pulse", "Clean White", "Futuristic AI"],
                value="Futuristic AI",
                label="Select Theme",
                interactive=True
            )

    with gr.Row():
        # Left Column: Inputs
        with gr.Column(scale=1):
            with gr.Group():
                gr.Markdown("### 🤒 Patient Input")
                audio_input = gr.Audio(sources=["microphone"], type="filepath", label="Describe Symptoms")
                image_input = gr.Image(type="filepath", label="Upload Visible Symptoms (Optional)")
                submit_btn = gr.Button("Analyze Symptoms", variant="primary", size="lg")

        # Right Column: Outputs
        with gr.Column(scale=1):
            with gr.Group():
                gr.Markdown("### 👨‍⚕️ Doctor's Analysis")
                voice_output = gr.Audio(label="Doctor's Voice", autoplay=True)
                doctor_text = gr.Textbox(label="Doctor's Response", lines=4, show_copy_button=True)
                stt_output = gr.Textbox(label="Transcribed Symptoms", lines=2)

    # Event Listeners
    submit_btn.click(
        fn=process_inputs,
        inputs=[audio_input, image_input],
        outputs=[stt_output, doctor_text, voice_output]
    )

    # Theme Switching Logic - Inlined JS because global injection can be tricky in some Gradio versions
    js_change_theme = """
    (theme) => {
        const container = document.querySelector('.gradio-container');
        container.classList.remove('theme-medical', 'theme-dark', 'theme-white', 'theme-future');
        
        if (theme === 'Medical Blue') {
            container.classList.add('theme-medical');
        } else if (theme === 'Dark Pulse') {
            container.classList.add('theme-dark');
        } else if (theme === 'Clean White') {
            container.classList.add('theme-white');
        } else if (theme === 'Futuristic AI') {
            container.classList.add('theme-future');
        }
    }
    """
    
    js_load_theme = """
    () => {
        const container = document.querySelector('.gradio-container');
        container.classList.add('theme-future');
    }
    """

    theme_dropdown.change(
        fn=None,
        inputs=[theme_dropdown],
        outputs=None,
        js=js_change_theme
    )
    
    # Set default theme on load
    demo.load(None, None, None, js=js_load_theme)

if __name__ == "__main__":
    demo.launch(debug=True)