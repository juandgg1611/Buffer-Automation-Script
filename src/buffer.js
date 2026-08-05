const axios = require('axios');
const { config } = require('./config');

// ─────────────────────────────────────────────
//  BUFFER API — creates scheduled posts
//  Docs: https://buffer.com/developers/api
// ─────────────────────────────────────────────

const BUFFER_GRAPHQL_URL = 'https://api.buffer.com/graphql';

/**
 * Shared Axios instance pre-configured for the Buffer GraphQL API.
 */
const bufferClient = axios.create({
  baseURL: BUFFER_GRAPHQL_URL,
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${config.buffer.accessToken}`
  },
  timeout: 30_000,
});

let cachedChannels = null;

async function getChannels() {
  if (cachedChannels) return cachedChannels;
  
  const query = `
    query {
      channels(input: { organizationId: "${config.buffer.organizationId}" }) {
        id
        service
      }
    }
  `;
  
  const res = await bufferClient.post('', { query });
  if (res.data.errors) throw new Error(res.data.errors[0].message);
  
  cachedChannels = res.data.data.channels;
  return cachedChannels;
}

/**
 * Creates a scheduled video post for a single channel.
 */
async function createScheduledPostForChannel(channelId, service, { videoUrl, caption, comment, scheduledAt }) {
  const mutation = `
    mutation CreatePost($input: CreatePostInput!) {
      createPost(input: $input) {
        ... on PostActionSuccess {
          post {
            id
            dueAt
            status
          }
        }
        ... on InvalidInputError { message }
        ... on LimitReachedError { message }
        ... on UnauthorizedError { message }
        ... on UnexpectedError { message }
        ... on RestProxyError { message }
      }
    }
  `;

  const input = {
    channelId,
    text: caption,
    dueAt: scheduledAt.toISOString(),
    mode: 'customScheduled',
    schedulingType: 'automatic',
    needsApproval: false,
    assets: [
      {
        video: { url: videoUrl }
      }
    ]
  };

  // Add required network-specific metadata
  if (service === 'instagram') {
    input.metadata = { instagram: { type: 'reel', shouldShareToFeed: true } };
    if (comment) {
      if (process.env.USE_FIRST_COMMENT === 'true') {
        input.metadata.instagram.firstComment = comment;
      } else {
        // Buffer Free Plan limitation fallback
        input.text = input.text + '\n\n👇 ' + comment;
      }
    }
  } else if (service === 'youtube') {
    input.metadata = { youtube: { type: 'short', privacy: 'PUBLIC' } };
  }
  // TikTok currently doesn't require specific metadata for basic posts

  try {
    const response = await bufferClient.post('', {
      query: mutation,
      variables: { input }
    });

    if (response.data.errors) {
      throw new Error(response.data.errors.map(e => e.message).join(', '));
    }

    const createPostData = response.data.data.createPost;
    
    if (createPostData.message) {
       throw new Error(createPostData.message);
    }

    const post = createPostData.post;
    if (!post) {
       throw new Error('No post data returned. ' + JSON.stringify(createPostData));
    }
    
    return {
      postId: post.id,
      scheduledAt: post.dueAt
    };
  } catch (err) {
    const apiMsg = err.response?.data?.message || err.message;
    throw new Error(`[Buffer] ❌  Failed to create post for channel ${channelId}: ${apiMsg}`);
  }
}

/**
 * Creates a scheduled video post on Buffer for all configured channels.
 */
async function createScheduledPost({ videoUrl, caption, comment, scheduledAt }) {
  console.log(`[Buffer] 📅  Scheduling post for ${scheduledAt.toISOString()}...`);

  const profileIds = config.buffer.profileIds;
  
  if (!profileIds || profileIds.length === 0) {
    throw new Error('No Buffer profile IDs configured in .env');
  }

  // Fetch channels to know what service they belong to
  const channels = await getChannels();
  const channelMap = new Map(channels.map(c => [c.id, c.service]));

  const results = [];
  for (const channelId of profileIds) {
    const service = channelMap.get(channelId) || 'unknown';
    const result = await createScheduledPostForChannel(channelId, service, { videoUrl, caption, comment, scheduledAt });
    console.log(`[Buffer] ✅  Post created for channel ${channelId} (${service})! ID: ${result.postId}`);
    results.push(result);
  }

  return results[0];
}

/**
 * Adds a first comment to an existing Buffer post.
 * NOTE: Skipped in this GraphQL migration.
 */
async function addFirstComment(postId, comment) {
  // En la migración a GraphQL, los comentarios iniciales requieren una mutación o interacción separada 
  // que aún no está completamente documentada o estable para video assets en la v1. 
  // Retornaremos false por ahora como se acordó en el plan de implementación.
  console.warn(`[Buffer] ⚠️   First comment not fully supported in new GraphQL API yet. Skipping.`);
  return false;
}

/**
 * Full pipeline: creates a post AND adds the first comment.
 *
 * @param {Object} params
 * @param {string} params.videoUrl
 * @param {string} params.caption
 * @param {string} params.comment
 * @param {Date}   params.scheduledAt
 * @returns {Promise<{ postId: string, scheduledAt: string, commentAdded: boolean }>}
 */
async function publishToBuffer({ videoUrl, caption, comment, scheduledAt }) {
  const { postId, scheduledAt: confirmedAt } = await createScheduledPost({
    videoUrl,
    caption,
    comment,
    scheduledAt,
  });

  const commentAdded = await addFirstComment(postId, comment);

  return { postId, scheduledAt: confirmedAt, commentAdded };
}

module.exports = { publishToBuffer, createScheduledPost, addFirstComment };
