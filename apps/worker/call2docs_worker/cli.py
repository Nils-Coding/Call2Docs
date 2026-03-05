"""CLI entry point for the Call2Docs worker.

Reads a WorkerRequest as JSON from stdin, runs the pipeline,
and outputs the WorkerResponse as JSON to stdout.
"""

from __future__ import annotations

import json
import logging
import sys

from call2docs_worker.pipeline import run_pipeline
from call2docs_worker.schemas import WorkerRequest


def setup_logging() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        stream=sys.stderr,
    )


def main() -> None:
    setup_logging()
    logger = logging.getLogger(__name__)

    try:
        raw_input = sys.stdin.read()
        request = WorkerRequest.model_validate_json(raw_input)
    except Exception as e:
        logger.error("Failed to parse input: %s", e)
        error_response = {"success": False, "error": f"Invalid input: {e}"}
        print(json.dumps(error_response))
        sys.exit(1)

    logger.info("Processing session %s", request.session_id)
    response = run_pipeline(request)

    print(response.model_dump_json())


if __name__ == "__main__":
    main()
