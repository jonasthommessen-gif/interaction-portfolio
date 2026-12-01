import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  DeleteObjectsCommand,
} from '@aws-sdk/client-s3'

const BUCKET = 'portfolio-media'

let client: S3Client | null = null

export function hasObjectStorage(): boolean {
  return Boolean(
    process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY &&
      process.env.AWS_ENDPOINT_URL_S3 &&
      process.env.AWS_REGION,
  )
}

function getClient(): S3Client {
  if (!hasObjectStorage()) {
    throw new Error('Object storage env vars are not configured')
  }
  if (!client) {
    client = new S3Client({
      region: process.env.AWS_REGION,
      endpoint: process.env.AWS_ENDPOINT_URL_S3,
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
      },
    })
  }
  return client
}

/** Public URL for a key in the public_read portfolio-media bucket. */
export function publicObjectUrl(key: string): string {
  const endpoint = (process.env.AWS_ENDPOINT_URL_S3 || '').replace(/\/$/, '')
  const encoded = key
    .split('/')
    .map((p) => encodeURIComponent(p))
    .join('/')
  return `${endpoint}/${BUCKET}/${encoded}`
}

export async function uploadObject(
  key: string,
  body: Buffer | Uint8Array,
  contentType: string,
): Promise<void> {
  const s3 = getClient()
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    }),
  )
}

export async function deleteObject(key: string): Promise<void> {
  const s3 = getClient()
  await s3.send(
    new DeleteObjectCommand({
      Bucket: BUCKET,
      Key: key,
    }),
  )
}

/** Delete every object under a prefix (e.g. archive/). */
export async function deletePrefix(prefix: string): Promise<number> {
  const s3 = getClient()
  let deleted = 0
  let continuationToken: string | undefined
  do {
    const listed = await s3.send(
      new ListObjectsV2Command({
        Bucket: BUCKET,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      }),
    )
    const keys = (listed.Contents ?? [])
      .map((o) => o.Key)
      .filter((k): k is string => Boolean(k))
    if (keys.length) {
      await s3.send(
        new DeleteObjectsCommand({
          Bucket: BUCKET,
          Delete: { Objects: keys.map((Key) => ({ Key })) },
        }),
      )
      deleted += keys.length
    }
    continuationToken = listed.IsTruncated ? listed.NextContinuationToken : undefined
  } while (continuationToken)
  return deleted
}
