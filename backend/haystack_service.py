#!/usr/bin/env python3
"""
Haystack Document Retrieval Service
Implements Deepset Haystack for enhanced document retrieval and search capabilities
as specified in the JD requirements (Second Milestone)
"""

import os
import sys
import json
import logging
from typing import List, Dict, Any, Optional
from pathlib import Path
import asyncio
from datetime import datetime

# Haystack imports
from haystack import Pipeline, Document
from haystack.components.retrievers import InMemoryBM25Retriever
from haystack.components.readers import ExtractiveReader
from haystack.components.generators import OpenAIGenerator
from haystack.components.builders import PromptBuilder
from haystack.components.embedders import SentenceTransformersTextEmbedder, SentenceTransformersDocumentEmbedder
from haystack.components.retrievers import InMemoryEmbeddingRetriever
from haystack.document_stores import InMemoryDocumentStore
from haystack.components.preprocessors import DocumentSplitter, DocumentCleaner
from haystack.components.writers import DocumentWriter
from haystack.utils import Secret

# Additional imports
import requests
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class HaystackDocumentStore:
    """
    Haystack-powered document store for enhanced retrieval capabilities
    """
    
    def __init__(self, chatbot_id: str):
        self.chatbot_id = chatbot_id
        self.document_store = InMemoryDocumentStore()
        self.embedding_model = "sentence-transformers/all-MiniLM-L6-v2"
        
        # Initialize components
        self._init_components()
        self._build_pipelines()
        
        logger.info(f"Initialized Haystack document store for chatbot {chatbot_id}")
    
    def _init_components(self):
        """Initialize Haystack components"""
        
        # Document processing components
        self.document_cleaner = DocumentCleaner()
        self.document_splitter = DocumentSplitter(
            split_by="sentence",
            split_length=3,
            split_overlap=1
        )
        
        # Embedding components
        self.doc_embedder = SentenceTransformersDocumentEmbedder(
            model=self.embedding_model
        )
        self.text_embedder = SentenceTransformersTextEmbedder(
            model=self.embedding_model
        )
        
        # Retrieval components
        self.embedding_retriever = InMemoryEmbeddingRetriever(
            document_store=self.document_store,
            top_k=5
        )
        self.bm25_retriever = InMemoryBM25Retriever(
            document_store=self.document_store,
            top_k=5
        )
        
        # Document writer
        self.document_writer = DocumentWriter(
            document_store=self.document_store
        )
        
        # Generator for RAG
        api_key = os.getenv('OPENAI_API_KEY')
        self.generator = OpenAIGenerator(
            api_key=Secret.from_token(api_key) if api_key else None,
            model="gpt-3.5-turbo"
        ) if api_key else None
        
        # Prompt builder
        self.prompt_builder = PromptBuilder(
            template="""
            Given the following context documents, answer the user's question.
            
            Context:
            {% for doc in documents %}
            {{ doc.content }}
            {% endfor %}
            
            Question: {{ question }}
            
            Answer:
            """
        )
    
    def _build_pipelines(self):
        """Build Haystack pipelines for indexing and retrieval"""
        
        # Indexing pipeline
        self.indexing_pipeline = Pipeline()
        self.indexing_pipeline.add_component("cleaner", self.document_cleaner)
        self.indexing_pipeline.add_component("splitter", self.document_splitter)
        self.indexing_pipeline.add_component("embedder", self.doc_embedder)
        self.indexing_pipeline.add_component("writer", self.document_writer)
        
        # Connect components
        self.indexing_pipeline.connect("cleaner", "splitter")
        self.indexing_pipeline.connect("splitter", "embedder")
        self.indexing_pipeline.connect("embedder", "writer")
        
        # Hybrid retrieval pipeline (BM25 + Embedding)
        self.retrieval_pipeline = Pipeline()
        self.retrieval_pipeline.add_component("text_embedder", self.text_embedder)
        self.retrieval_pipeline.add_component("embedding_retriever", self.embedding_retriever)
        self.retrieval_pipeline.add_component("bm25_retriever", self.bm25_retriever)
        
        # Connect components
        self.retrieval_pipeline.connect("text_embedder.embedding", "embedding_retriever.query_embedding")
        
        # RAG pipeline (if OpenAI key available)
        if self.generator:
            self.rag_pipeline = Pipeline()
            self.rag_pipeline.add_component("text_embedder", self.text_embedder)
            self.rag_pipeline.add_component("retriever", self.embedding_retriever)
            self.rag_pipeline.add_component("prompt_builder", self.prompt_builder)
            self.rag_pipeline.add_component("generator", self.generator)
            
            # Connect RAG components
            self.rag_pipeline.connect("text_embedder.embedding", "retriever.query_embedding")
            self.rag_pipeline.connect("retriever", "prompt_builder.documents")
            self.rag_pipeline.connect("prompt_builder", "generator")
    
    def add_documents(self, documents: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Add documents to the Haystack document store
        
        Args:
            documents: List of document dictionaries with 'content', 'filename', etc.
            
        Returns:
            Processing results
        """
        try:
            haystack_docs = []
            
            for doc_data in documents:
                # Create Haystack Document
                doc = Document(
                    content=doc_data.get('content', ''),
                    meta={
                        'filename': doc_data.get('filename', ''),
                        'original_filename': doc_data.get('original_filename', ''),
                        'chatbot_id': self.chatbot_id,
                        'file_type': doc_data.get('file_type', ''),
                        'upload_date': datetime.now().isoformat(),
                        **doc_data.get('metadata', {})
                    }
                )
                haystack_docs.append(doc)
            
            # Process documents through indexing pipeline
            result = self.indexing_pipeline.run({
                "cleaner": {"documents": haystack_docs}
            })
            
            processed_count = len(result.get("writer", {}).get("documents_written", []))
            
            logger.info(f"Added {processed_count} documents to Haystack store for chatbot {self.chatbot_id}")
            
            return {
                "success": True,
                "documents_processed": processed_count,
                "total_documents": len(haystack_docs),
                "store_size": self.document_store.count_documents()
            }
            
        except Exception as e:
            logger.error(f"Error adding documents to Haystack: {str(e)}")
            return {
                "success": False,
                "error": str(e),
                "documents_processed": 0
            }
    
    def search_documents(self, query: str, top_k: int = 5, method: str = "hybrid") -> Dict[str, Any]:
        """
        Search documents using Haystack retrieval
        
        Args:
            query: Search query
            top_k: Number of results to return
            method: "embedding", "bm25", or "hybrid"
            
        Returns:
            Search results
        """
        try:
            if method == "embedding":
                # Use embedding-based retrieval
                result = self.retrieval_pipeline.run({
                    "text_embedder": {"text": query},
                    "embedding_retriever": {"top_k": top_k}
                })
                documents = result.get("embedding_retriever", {}).get("documents", [])
                
            elif method == "bm25":
                # Use BM25 retrieval
                result = self.retrieval_pipeline.run({
                    "bm25_retriever": {"query": query, "top_k": top_k}
                })
                documents = result.get("bm25_retriever", {}).get("documents", [])
                
            else:  # hybrid
                # Combine both methods
                embedding_result = self.retrieval_pipeline.run({
                    "text_embedder": {"text": query},
                    "embedding_retriever": {"top_k": top_k // 2}
                })
                
                bm25_result = self.retrieval_pipeline.run({
                    "bm25_retriever": {"query": query, "top_k": top_k // 2}
                })
                
                embedding_docs = embedding_result.get("embedding_retriever", {}).get("documents", [])
                bm25_docs = bm25_result.get("bm25_retriever", {}).get("documents", [])
                
                # Combine and deduplicate
                documents = embedding_docs + bm25_docs
                seen_content = set()
                unique_docs = []
                for doc in documents:
                    if doc.content not in seen_content:
                        unique_docs.append(doc)
                        seen_content.add(doc.content)
                documents = unique_docs[:top_k]
            
            # Format results
            results = []
            for doc in documents:
                results.append({
                    "content": doc.content,
                    "score": getattr(doc, 'score', 0.0),
                    "metadata": doc.meta,
                    "filename": doc.meta.get('filename', ''),
                    "chunk_id": doc.id
                })
            
            logger.info(f"Found {len(results)} documents for query: {query[:50]}...")
            
            return {
                "success": True,
                "query": query,
                "method": method,
                "results": results,
                "total_found": len(results)
            }
            
        except Exception as e:
            logger.error(f"Error searching documents: {str(e)}")
            return {
                "success": False,
                "error": str(e),
                "results": []
            }
    
    def generate_answer(self, question: str, top_k: int = 5) -> Dict[str, Any]:
        """
        Generate answer using RAG pipeline
        
        Args:
            question: User question
            top_k: Number of context documents to retrieve
            
        Returns:
            Generated answer with context
        """
        try:
            if not self.generator:
                # Fallback to retrieval only
                search_result = self.search_documents(question, top_k, "hybrid")
                if search_result["success"] and search_result["results"]:
                    context = "\n\n".join([r["content"] for r in search_result["results"][:3]])
                    return {
                        "success": True,
                        "answer": f"Based on the available documents: {context[:500]}...",
                        "context_documents": search_result["results"],
                        "method": "retrieval_only"
                    }
                else:
                    return {
                        "success": False,
                        "error": "No relevant documents found",
                        "answer": "I couldn't find relevant information to answer your question."
                    }
            
            # Use full RAG pipeline
            result = self.rag_pipeline.run({
                "text_embedder": {"text": question},
                "retriever": {"top_k": top_k},
                "prompt_builder": {"question": question},
                "generator": {"prompt": ""}  # Will be filled by prompt_builder
            })
            
            answer = result.get("generator", {}).get("replies", [""])[0]
            context_docs = result.get("retriever", {}).get("documents", [])
            
            # Format context documents
            context_results = []
            for doc in context_docs:
                context_results.append({
                    "content": doc.content,
                    "score": getattr(doc, 'score', 0.0),
                    "metadata": doc.meta,
                    "filename": doc.meta.get('filename', '')
                })
            
            logger.info(f"Generated answer for question: {question[:50]}...")
            
            return {
                "success": True,
                "answer": answer,
                "context_documents": context_results,
                "method": "rag_pipeline",
                "question": question
            }
            
        except Exception as e:
            logger.error(f"Error generating answer: {str(e)}")
            return {
                "success": False,
                "error": str(e),
                "answer": "I encountered an error while processing your question."
            }
    
    def get_stats(self) -> Dict[str, Any]:
        """Get document store statistics"""
        try:
            return {
                "total_documents": self.document_store.count_documents(),
                "chatbot_id": self.chatbot_id,
                "embedding_model": self.embedding_model,
                "has_openai_generator": self.generator is not None
            }
        except Exception as e:
            logger.error(f"Error getting stats: {str(e)}")
            return {"error": str(e)}
    
    def clear_documents(self) -> Dict[str, Any]:
        """Clear all documents from the store"""
        try:
            self.document_store.delete_documents()
            logger.info(f"Cleared all documents for chatbot {self.chatbot_id}")
            return {"success": True, "message": "All documents cleared"}
        except Exception as e:
            logger.error(f"Error clearing documents: {str(e)}")
            return {"success": False, "error": str(e)}


class HaystackService:
    """
    Main Haystack service that manages multiple chatbot document stores
    """
    
    def __init__(self):
        self.stores: Dict[str, HaystackDocumentStore] = {}
        logger.info("Initialized Haystack Service")
    
    def get_or_create_store(self, chatbot_id: str) -> HaystackDocumentStore:
        """Get existing store or create new one for chatbot"""
        if chatbot_id not in self.stores:
            self.stores[chatbot_id] = HaystackDocumentStore(chatbot_id)
        return self.stores[chatbot_id]
    
    def process_request(self, request_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Process incoming requests from Node.js backend
        
        Expected request format:
        {
            "action": "add_documents|search|generate_answer|get_stats|clear",
            "chatbot_id": "uuid",
            "data": {...}
        }
        """
        try:
            action = request_data.get("action")
            chatbot_id = request_data.get("chatbot_id")
            data = request_data.get("data", {})
            
            if not chatbot_id:
                return {"success": False, "error": "chatbot_id is required"}
            
            store = self.get_or_create_store(chatbot_id)
            
            if action == "add_documents":
                return store.add_documents(data.get("documents", []))
            
            elif action == "search":
                return store.search_documents(
                    query=data.get("query", ""),
                    top_k=data.get("top_k", 5),
                    method=data.get("method", "hybrid")
                )
            
            elif action == "generate_answer":
                return store.generate_answer(
                    question=data.get("question", ""),
                    top_k=data.get("top_k", 5)
                )
            
            elif action == "get_stats":
                return store.get_stats()
            
            elif action == "clear":
                return store.clear_documents()
            
            else:
                return {"success": False, "error": f"Unknown action: {action}"}
                
        except Exception as e:
            logger.error(f"Error processing request: {str(e)}")
            return {"success": False, "error": str(e)}


def main():
    """Main function for running as standalone service"""
    import argparse
    
    parser = argparse.ArgumentParser(description="Haystack Document Retrieval Service")
    parser.add_argument("--port", type=int, default=5000, help="Port to run the service on")
    parser.add_argument("--host", default="localhost", help="Host to bind the service to")
    args = parser.parse_args()
    
    # Initialize service
    service = HaystackService()
    
    # Simple HTTP server for testing
    from http.server import HTTPServer, BaseHTTPRequestHandler
    import urllib.parse
    
    class HaystackRequestHandler(BaseHTTPRequestHandler):
        def do_POST(self):
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                request_data = json.loads(post_data.decode('utf-8'))
                
                response = service.process_request(request_data)
                
                self.send_response(200)
                self.send_header('Content-type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                
                self.wfile.write(json.dumps(response).encode('utf-8'))
                
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-type', 'application/json')
                self.end_headers()
                
                error_response = {"success": False, "error": str(e)}
                self.wfile.write(json.dumps(error_response).encode('utf-8'))
        
        def do_OPTIONS(self):
            self.send_response(200)
            self.send_header('Access-Control-Allow-Origin', '*')
            self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            self.end_headers()
    
    # Start server
    server = HTTPServer((args.host, args.port), HaystackRequestHandler)
    logger.info(f"Haystack service running on http://{args.host}:{args.port}")
    
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        logger.info("Shutting down Haystack service")
        server.shutdown()


if __name__ == "__main__":
    main()
