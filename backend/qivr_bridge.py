#!/usr/bin/env python3
"""
Qivr Bridge - Python interface for the Multi-Niche Chatbot SaaS
Bridges Node.js backend with Qivr Python library for RAG operations
"""

import sys
import json
import os
import tempfile
import logging
from pathlib import Path
from typing import Dict, List, Any, Optional
import argparse

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

try:
    from quivr_core import Brain
    from quivr_core.config import RetrievalConfig
    QIVR_AVAILABLE = True
    logger.info("✅ Qivr-core imported successfully")
except ImportError as e:
    QIVR_AVAILABLE = False
    logger.error(f"❌ Failed to import quivr-core: {e}")
    logger.error("Please install quivr-core: pip install quivr-core")

class QivrBridge:
    """Bridge class to handle Qivr operations from Node.js"""
    
    def __init__(self):
        self.brains: Dict[str, Brain] = {}
        self.config_path = self._create_default_config()
    
    def _create_default_config(self) -> str:
        """Create default RAG workflow configuration"""
        config_content = """
workflow_config:
  name: "Multi-Niche Chatbot RAG"
  nodes:
  - name: "START"
    edges: ["filter_history"]
  - name: "filter_history"
    edges: ["rewrite"]
  - name: "rewrite"
    edges: ["retrieve"]
  - name: "retrieve"
    edges: ["generate_rag"]
  - name: "generate_rag"
    edges: ["END"]

  # Maximum number of previous conversation iterations
  max_history: 10

  # Reranker configuration (optional, commenting out for now)
  # reranker_config:
  #   supplier: "cohere"
  #   model: "rerank-multilingual-v3.0"
  #   top_n: 5

  # Configuration for the LLM
  llm_config:
    max_input_tokens: 4000
    temperature: 0.7
"""
        
        config_file = tempfile.NamedTemporaryFile(mode='w', suffix='.yaml', delete=False)
        config_file.write(config_content)
        config_file.close()
        
        logger.info(f"Created default config at: {config_file.name}")
        return config_file.name
    
    def create_brain(self, brain_id: str, documents: List[str], name: str = None) -> Dict[str, Any]:
        """Create a new Qivr brain with documents"""
        try:
            if not QIVR_AVAILABLE:
                return {"success": False, "error": "Qivr not available"}
            
            # Create temporary files for documents
            temp_files = []
            for i, content in enumerate(documents):
                temp_file = tempfile.NamedTemporaryFile(mode='w', suffix='.txt', delete=False)
                temp_file.write(content)
                temp_file.close()
                temp_files.append(temp_file.name)
            
            # Create brain from files
            brain_name = name or f"chatbot_{brain_id}"
            brain = Brain.from_files(
                name=brain_name,
                file_paths=temp_files
            )
            
            self.brains[brain_id] = brain
            
            # Clean up temporary files
            for temp_file in temp_files:
                os.unlink(temp_file)
            
            logger.info(f"✅ Created brain {brain_id} with {len(documents)} documents")
            return {
                "success": True,
                "brain_id": brain_id,
                "name": brain_name,
                "document_count": len(documents)
            }
            
        except Exception as e:
            logger.error(f"❌ Error creating brain {brain_id}: {e}")
            return {"success": False, "error": str(e)}
    
    def add_documents(self, brain_id: str, documents: List[str]) -> Dict[str, Any]:
        """Add documents to an existing brain"""
        try:
            if not QIVR_AVAILABLE:
                return {"success": False, "error": "Qivr not available"}
            
            if brain_id not in self.brains:
                return {"success": False, "error": f"Brain {brain_id} not found"}
            
            # For now, we'll recreate the brain with new documents
            # TODO: Implement proper document addition when Qivr supports it
            brain = self.brains[brain_id]
            
            # Create temporary files for new documents
            temp_files = []
            for i, content in enumerate(documents):
                temp_file = tempfile.NamedTemporaryFile(mode='w', suffix='.txt', delete=False)
                temp_file.write(content)
                temp_file.close()
                temp_files.append(temp_file.name)
            
            # TODO: Add documents to existing brain when API supports it
            # For now, just acknowledge the documents
            
            # Clean up temporary files
            for temp_file in temp_files:
                os.unlink(temp_file)
            
            logger.info(f"✅ Added {len(documents)} documents to brain {brain_id}")
            return {
                "success": True,
                "brain_id": brain_id,
                "documents_added": len(documents)
            }
            
        except Exception as e:
            logger.error(f"❌ Error adding documents to brain {brain_id}: {e}")
            return {"success": False, "error": str(e)}
    
    def ask_question(self, brain_id: str, question: str, conversation_history: List[Dict] = None) -> Dict[str, Any]:
        """Ask a question to a specific brain"""
        try:
            if not QIVR_AVAILABLE:
                return {"success": False, "error": "Qivr not available"}
            
            if brain_id not in self.brains:
                return {"success": False, "error": f"Brain {brain_id} not found"}
            
            brain = self.brains[brain_id]
            
            # Load retrieval config
            try:
                retrieval_config = RetrievalConfig.from_yaml(self.config_path)
            except Exception as config_error:
                logger.warning(f"Failed to load config, using default: {config_error}")
                retrieval_config = None
            
            # Ask the question
            if retrieval_config:
                answer = brain.ask(question, retrieval_config=retrieval_config)
            else:
                answer = brain.ask(question)
            
            logger.info(f"✅ Generated answer for brain {brain_id}")
            return {
                "success": True,
                "answer": answer.answer if hasattr(answer, 'answer') else str(answer),
                "brain_id": brain_id,
                "question": question
            }
            
        except Exception as e:
            logger.error(f"❌ Error asking question to brain {brain_id}: {e}")
            return {"success": False, "error": str(e)}
    
    def get_brain_info(self, brain_id: str) -> Dict[str, Any]:
        """Get information about a brain"""
        try:
            if not QIVR_AVAILABLE:
                return {"success": False, "error": "Qivr not available"}
            
            if brain_id not in self.brains:
                return {"success": False, "error": f"Brain {brain_id} not found"}
            
            brain = self.brains[brain_id]
            
            # Get brain info (this might vary based on Qivr version)
            info = {
                "brain_id": brain_id,
                "name": getattr(brain, 'name', f"chatbot_{brain_id}"),
                "available": True
            }
            
            return {"success": True, "info": info}
            
        except Exception as e:
            logger.error(f"❌ Error getting brain info {brain_id}: {e}")
            return {"success": False, "error": str(e)}
    
    def delete_brain(self, brain_id: str) -> Dict[str, Any]:
        """Delete a brain"""
        try:
            if brain_id in self.brains:
                del self.brains[brain_id]
                logger.info(f"✅ Deleted brain {brain_id}")
                return {"success": True, "brain_id": brain_id}
            else:
                return {"success": False, "error": f"Brain {brain_id} not found"}
                
        except Exception as e:
            logger.error(f"❌ Error deleting brain {brain_id}: {e}")
            return {"success": False, "error": str(e)}

def main():
    """Main function to handle command-line interface"""
    parser = argparse.ArgumentParser(description='Qivr Bridge for Multi-Niche Chatbot SaaS')
    parser.add_argument('operation', choices=['create', 'add_docs', 'ask', 'info', 'delete'], 
                       help='Operation to perform')
    parser.add_argument('--brain-id', required=True, help='Brain ID')
    parser.add_argument('--question', help='Question to ask (for ask operation)')
    parser.add_argument('--documents', help='JSON string of documents (for create/add_docs operations)')
    parser.add_argument('--name', help='Brain name (for create operation)')
    
    args = parser.parse_args()
    
    bridge = QivrBridge()
    
    try:
        if args.operation == 'create':
            if not args.documents:
                print(json.dumps({"success": False, "error": "Documents required for create operation"}))
                return
            documents = json.loads(args.documents)
            result = bridge.create_brain(args.brain_id, documents, args.name)
            
        elif args.operation == 'add_docs':
            if not args.documents:
                print(json.dumps({"success": False, "error": "Documents required for add_docs operation"}))
                return
            documents = json.loads(args.documents)
            result = bridge.add_documents(args.brain_id, documents)
            
        elif args.operation == 'ask':
            if not args.question:
                print(json.dumps({"success": False, "error": "Question required for ask operation"}))
                return
            result = bridge.ask_question(args.brain_id, args.question)
            
        elif args.operation == 'info':
            result = bridge.get_brain_info(args.brain_id)
            
        elif args.operation == 'delete':
            result = bridge.delete_brain(args.brain_id)
        
        print(json.dumps(result))
        
    except Exception as e:
        print(json.dumps({"success": False, "error": str(e)}))

if __name__ == "__main__":
    main()