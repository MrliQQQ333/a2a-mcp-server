#!/usr/bin/env node
/**
 * A2A MCP Server
 * 
 * MCP Server that bridges to A2A agents
 * MCP Client (e.g., OpenClaw) → This Server → A2A Agent (Li Xiaoneng)
 */

import { readFileSync } from 'fs';

// A2A Client配置
const A2A_AGENT_URL = process.env.A2A_AGENT_URL || 'http://localhost:8080';
const A2A_AGENT_NAME = process.env.A2A_AGENT_NAME || 'LiXiaoneng';

// MCP协议常量
const JSONRPC_VERSION = '2.0';

// 工具定义
const tools = [
  {
    name: 'a2a_send_task',
    description: '发送任务给A2A Agent (李小能)',
    inputSchema: {
      type: 'object',
      properties: {
        task: { type: 'string', description: '任务描述' },
        skill: { type: 'string', description: '指定技能/能力' }
      },
      required: ['task']
    }
  },
  {
    name: 'a2a_query_memory',
    description: '查询A2A Agent的记忆',
    inputSchema: {
      type: 'object',
      properties: {
        topic: { type: 'string', description: '查询主题' }
      },
      required: ['topic']
    }
  },
  {
    name: 'a2a_get_capabilities',
    description: '获取A2A Agent的能力列表',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  },
  {
    name: 'a2a_search_github',
    description: '让A2A Agent搜索GitHub',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '搜索关键词' },
        limit: { type: 'number', description: '结果数量限制' }
      },
      required: ['query']
    }
  }
];

// 处理MCP请求
async function handleRequest(request) {
  const { method, params, id } = request;
  
  // 初始化响应
  const response = {
    jsonrpc: JSONRPC_VERSION,
    id
  };
  
  try {
    switch (method) {
      case 'initialize':
        response.result = {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: { name: 'a2a-mcp-server', version: '1.0.0' }
        };
        break;
        
      case 'tools/list':
        response.result = { tools };
        break;
        
      case 'tools/call':
        const { name, arguments: args } = params;
        
        switch (name) {
          case 'a2a_send_task':
            // 调用A2A Agent
            const taskResult = await callA2AAgent('send_task', { 
              task: args.task, 
              skill: args.skill 
            });
            response.result = { content: [{ type: 'text', text: taskResult }] };
            break;
            
          case 'a2a_query_memory':
            const memoryResult = await callA2AAgent('query_memory', { 
              topic: args.topic 
            });
            response.result = { content: [{ type: 'text', text: memoryResult }] };
            break;
            
          case 'a2a_get_capabilities':
            response.result = { content: [{ 
              type: 'text', 
              text: JSON.stringify({
                name: A2A_AGENT_NAME,
                url: A2A_AGENT_URL,
                capabilities: ['github_collect', 'web_crawl', 'memory', 'knowledge_base']
              }, null, 2)
            }]};
            break;
            
          case 'a2a_search_github':
            const searchResult = await callA2AAgent('search_github', { 
              query: args.query,
              limit: args.limit || 10
            });
            response.result = { content: [{ type: 'text', text: searchResult }] };
            break;
            
          default:
            response.error = { code: -32601, message: `Unknown tool: ${name}` };
        }
        break;
        
      case 'notifications/initialized':
        // 客户端初始化完成，不需要响应
        return null;
        
      default:
        response.error = { code: -32601, message: `Method not found: ${method}` };
    }
  } catch (error) {
    response.error = { code: -32603, message: error.message };
  }
  
  return response;
}

// 调用A2A Agent
async function callA2AAgent(method, params) {
  // 这里实现A2A协议调用
  // 由于防火墙限制，实际部署时这里需要连接到云服务器的A2A服务
  
  const payload = {
    jsonrpc: JSONRPC_VERSION,
    method,
    params,
    id: Date.now()
  };
  
  try {
    // 使用HTTP POST调用A2A Agent
    const response = await fetch(A2A_AGENT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    
    if (!response.ok) {
      throw new Error(`A2A call failed: ${response.status}`);
    }
    
    const result = await response.json();
    return typeof result === 'string' ? result : JSON.stringify(result, null, 2);
  } catch (error) {
    // 如果A2A服务不可用，返回友好的错误信息
    return JSON.stringify({
      error: 'A2A Agent暂时不可用',
      message: error.message,
      agent: A2A_AGENT_NAME,
      url: A2A_AGENT_URL,
      hint: '请确保A2A Agent已启动'
    }, null, 2);
  }
}

// MCP协议使用stdio，读取JSON-RPC请求并输出响应
async function main() {
  let buffer = '';
  
  // 监听stdin
  process.stdin.on('data', (chunk) => {
    buffer += chunk.toString();
    
    // 尝试解析完整的JSON-RPC消息
    try {
      const request = JSON.parse(buffer);
      buffer = '';
      
      // 处理请求
      handleRequest(request).then((response) => {
        if (response) {
          console.log(JSON.stringify(response));
        }
      });
    } catch (e) {
      // 还没收到完整的JSON，继续等待
    }
  });
  
  process.stdin.on('end', () => {
    process.exit(0);
  });
}

main();
