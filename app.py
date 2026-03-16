from flask import Flask, render_template, request, jsonify, send_file
from flask_cors import CORS
import os
from werkzeug.utils import secure_filename
from dotenv import load_dotenv
import traceback

# Load environment variables
load_dotenv()

# Import existing medical analysis functions
from brain_of_the_doctor import encode_image, analyze_image_with_query
from voice_of_the_patient import transcribe_with_groq
from voice_of_the_doctor import text_to_speech_with_elevenlabs

app = Flask(__name__)
CORS(app)  # Enable CORS for frontend

# Configuration
UPLOAD_FOLDER = 'uploads'
AUDIO_FOLDER = 'generated_audio'
ALLOWED_IMAGE_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
ALLOWED_AUDIO_EXTENSIONS = {'mp3', 'wav', 'webm', 'ogg'}

os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(AUDIO_FOLDER, exist_ok=True)

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['AUDIO_FOLDER'] = AUDIO_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size

# System prompt for the AI doctor
SYSTEM_PROMPT = """You have to act as a professional doctor, i know you are not but this is for learning purpose. 
What's in this image?. Do you find anything wrong with it medically? 
If you make a differential, suggest some remedies for them. Donot add any numbers or special characters in 
your response. Your response should be in one long paragraph. Also always answer as if you are answering to a real person.
Donot say 'In the image I see' but say 'With what I see, I think you have ....'
Dont respond as an AI model in markdown, your answer should mimic that of an actual doctor not an AI bot, 
Keep your answer concise (max 2 sentences). No preamble, start your answer right away please"""

def allowed_file(filename, allowed_extensions):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in allowed_extensions

@app.route('/')
def index():
    """Serve the main application page"""
    return render_template('index.html')

@app.route('/api/analyze', methods=['POST'])
def analyze():
    """
    Main endpoint for medical consultation
    Expects: audio file (multipart), optional image file (multipart)
    Returns: JSON with transcription, diagnosis, and audio file path
    """
    try:
        # Check if audio file is present
        if 'audio' not in request.files:
            return jsonify({'error': 'No audio file provided'}), 400
        
        audio_file = request.files['audio']
        image_file = request.files.get('image')  # Optional
        
        if audio_file.filename == '':
            return jsonify({'error': 'No audio file selected'}), 400
        
        # Save audio file
        if audio_file and allowed_file(audio_file.filename, ALLOWED_AUDIO_EXTENSIONS):
            audio_filename = secure_filename(audio_file.filename)
            audio_path = os.path.join(app.config['UPLOAD_FOLDER'], audio_filename)
            audio_file.save(audio_path)
        else:
            return jsonify({'error': 'Invalid audio file format'}), 400
        
        # Transcribe audio
        transcription = transcribe_with_groq(
            GROQ_API_KEY=os.environ.get("GROQ_API_KEY"),
            audio_filepath=audio_path,
            stt_model="whisper-large-v3"
        )
        
        # Handle optional image
        diagnosis = ""
        if image_file and image_file.filename != '':
            if allowed_file(image_file.filename, ALLOWED_IMAGE_EXTENSIONS):
                image_filename = secure_filename(image_file.filename)
                image_path = os.path.join(app.config['UPLOAD_FOLDER'], image_filename)
                image_file.save(image_path)
                
                # Analyze image with query
                encoded_img = encode_image(image_path)
                diagnosis = analyze_image_with_query(
                    query=SYSTEM_PROMPT + transcription,
                    encoded_image=encoded_img,
                    model="meta-llama/llama-4-scout-17b-16e-instruct"
                )
            else:
                diagnosis = "Invalid image format. Please upload a valid image file."
        else:
            diagnosis = "No image provided for me to analyze. Please describe your symptoms or upload an image."
        
        # Generate voice response
        output_audio_path = os.path.join(app.config['AUDIO_FOLDER'], 'doctor_response.mp3')
        text_to_speech_with_elevenlabs(
            input_text=diagnosis,
            output_filepath=output_audio_path
        )
        
        # Return results
        return jsonify({
            'success': True,
            'transcription': transcription,
            'diagnosis': diagnosis,
            'audio_url': '/api/audio/doctor_response.mp3'
        })
    
    except Exception as e:
        print(f"Error in analyze endpoint: {str(e)}")
        traceback.print_exc()
        return jsonify({'error': f'Server error: {str(e)}'}), 500

@app.route('/api/analyze-report', methods=['POST'])
def analyze_report():
    """
    Endpoint for medical report analysis
    Expects: report file (multipart)
    Returns: JSON with summary, findings, and recommendations
    """
    try:
        # Check if report file is present
        if 'report' not in request.files:
            return jsonify({'error': 'No report file provided'}), 400
        
        report_file = request.files['report']
        
        if report_file.filename == '':
            return jsonify({'error': 'No report file selected'}), 400
        
        # Save report file
        if report_file and allowed_file(report_file.filename, ALLOWED_IMAGE_EXTENSIONS):
            report_filename = secure_filename(report_file.filename)
            report_path = os.path.join(app.config['UPLOAD_FOLDER'], report_filename)
            report_file.save(report_path)
            
            # Analyze the medical report
            encoded_report = encode_image(report_path)
            
            analysis_prompt = """You are a medical professional analyzing a medical report. 
            Analyze this medical report and provide:
            1. A brief summary of what type of report this is
            2. Key findings and observations (include specific values if it's a lab report)
            3. Potential health concerns or conditions indicated
            4. General recommendations (always include: consult with a doctor for proper diagnosis)
            
            Keep your response clear, factual, and easy to understand. Avoid medical jargon where possible.
            Structure your response in three clear sections: Summary, Findings, and Recommendations.
            DO NOT use markdown formatting. Use plain text only."""
            
            analysis_result = analyze_image_with_query(
                query=analysis_prompt,
                encoded_image=encoded_report,
                model="meta-llama/llama-4-scout-17b-16e-instruct"
            )
            
            # Parse the result into sections
            # Simple parsing - split by common section headers
            sections = {
                'summary': '',
                'findings': '',
                'recommendations': ''
            }
            
            # Try to extract sections from the response
            lines = analysis_result.split('\n')
            current_section = 'summary'
            
            for line in lines:
                line_lower = line.lower().strip()
                if 'finding' in line_lower or 'observation' in line_lower:
                    current_section = 'findings'
                    continue
                elif 'recommendation' in line_lower or 'suggest' in line_lower:
                    current_section = 'recommendations'
                    continue
                
                if line.strip():
                    sections[current_section] += line + ' '
            
            # If parsing didn't work well, use the full response
            if not sections['summary'] and not sections['findings']:
                sections['summary'] = analysis_result[:200] + '...'
                sections['findings'] = analysis_result
                sections['recommendations'] = 'Please consult with a qualified healthcare professional for proper diagnosis and treatment.'
            
            # Return results
            return jsonify({
                'success': True,
                'summary': sections['summary'].strip() or 'Medical report uploaded successfully.',
                'findings': sections['findings'].strip() or analysis_result,
                'recommendations': sections['recommendations'].strip() or 'Please consult with a qualified healthcare professional for proper diagnosis and treatment.'
            })
            
        else:
            return jsonify({'error': 'Invalid file format. Please upload an image file.'}), 400
    
    except Exception as e:
        print(f"Error in analyze-report endpoint: {str(e)}")
        traceback.print_exc()
        return jsonify({'error': f'Server error: {str(e)}'}), 500

@app.route('/api/audio/<filename>')
def get_audio(filename):
    """Serve generated audio files"""
    try:
        return send_file(
            os.path.join(app.config['AUDIO_FOLDER'], filename),
            mimetype='audio/mpeg'
        )
    except Exception as e:
        return jsonify({'error': 'Audio file not found'}), 404

if __name__ == '__main__':
    print("AI Powered Medical Assistant Server Starting...")
    print("Open http://localhost:5000 in your browser")
    app.run(debug=True, port=5000)

