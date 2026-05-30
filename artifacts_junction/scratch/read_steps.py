import json
import sys

sys.stdout.reconfigure(encoding='utf-8')
log_path = r"C:\Users\andy2\.gemini\antigravity\brain\ec3804e6-8096-421d-b4fd-2309991305d8\.system_generated\logs\transcript.jsonl"

with open(log_path, 'r', encoding='utf-8') as f:
    for line in f:
        step = json.loads(line)
        idx = step.get('step_index', 0)
        if 1010 <= idx <= 1032:
            print(f"=== Step {idx} (Type: {step.get('type')}, Source: {step.get('source')}) ===")
            content = step.get('content', '')
            if content:
                print(f"Content:\n{content}")
            tc = step.get('tool_calls', [])
            if tc:
                print(f"Tool Calls: {json.dumps(tc, indent=2, ensure_ascii=False)}")
            print("\n" + "="*80 + "\n")
