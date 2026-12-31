from adapters.inference_client import backend_name, default_model
import threading
import time
from services.notifier import TwilioNotifier

class AppState:
    def __init__(self):
        self.lock = threading.Lock()
        self.frame_ready = threading.Condition(self.lock)
        self.cloud_consent = None
        self.cloud_sources = {}
        self.source_results = {}
        self.camera_plan = None
        self.source_lock = threading.RLock()
        self.latest_frame = None
        self.latest_frame_at = 0
        self.selected_frame = None
        self.selected_frame_at = 0
        self.risk_score = 0.0
        self.risk_binary = False
        self.risk_explanation = ""
        self.consecutive_risk_count = 0
        self.analysis_running = False
        self.last_inference_at = ""
        self.last_inference_latency_ms = 0
        self.last_inference_model = ""
        self.last_inference_error = ""
        self.last_inference_text = ""
        self.streaming_inference_text = ""
        self.streaming_source_id = ""
        self.analysis_epoch = 0
        
        self.decision_settings = {"mode": "direct", "scenarios": ["person", "baby", "fire", "smoke", "pet"]}
        self.decision_result = None
        self.decision_history = []

        # Settings
        self.auto_analyze = False
        self.analysis_interval = 5.0
        self.continuous_analysis = False
        self.inference_backend = backend_name()
        self.scoring_model = default_model()
        self.risk_threshold = 3
        self.show_inference_overlay = True
        self.alert_cooldown = 60.0
        self.last_alert_time = 0.0
        self.enable_audio = False # New: Audio Toggle
        self.audio_device = "default"

        # Sound detection
        self.enable_sound_detection = False
        self.sound_risk = False
        self.sound_score = 0.0
        self.sound_label = ""
        self.sound_fps = 0.0
        self.sound_last_ts = 0.0
        self.sound_db = -120.0
        self.sound_threshold_db = -35.0
        
        # Notifier
        self.notifier = TwilioNotifier()
        self.alert_receiver = ""
        self.custom_msg = ""
        self.webhook_url = ""
        self.enable_sms = False
        self.enable_webhook = False

        # Multi-source situation room
        self.local_source_id = "agx-local"
        self.selected_source_id = self.local_source_id
        self.selected_source_label = "本機相機"
        self.active_source_id = self.local_source_id
        self.ui_mode = "situation"
        self.situation_room_client_id = ""
        self.sources = {
            self.local_source_id: {
                "id": self.local_source_id,
                "label": self.selected_source_label,
                "kind": "local",
                "path": "camera",
                "status": "online",
                "last_seen": time.time(),
                "updated_at": "",
                "is_local": True,
            }
        }
        
        # Thread references
        self.usb_frames = {}
        self.usb_manager = None
        self.camera_thread = None
        self.analysis_thread = None
        self.sound_thread = None
        self.selected_source_thread = None
