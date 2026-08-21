"""Flask application factory."""
from flask import Flask
from server.db.database import get_db
from server.orchestrator.orchestrator import RecoveryOrchestrator
from server.api.routes import init_routes


def create_app():
    app = Flask(__name__, static_folder="../static", static_url_path="")
    app.config["SECRET_KEY"] = "recovery-suite-dev"

    # Init DB
    get_db()
    print("📦 Database initialized")

    # Init orchestrator
    orchestrator = RecoveryOrchestrator()
    print("🤖 Agent orchestrator initialized")

    # Register API
    api_bp = init_routes(orchestrator)
    app.register_blueprint(api_bp)

    # Serve frontend
    @app.route("/")
    def index():
        return app.send_static_file("index.html")

    return app
