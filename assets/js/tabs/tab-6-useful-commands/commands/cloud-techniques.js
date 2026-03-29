usefullCommandList["cloud_techniques"] = [
    {
        chapter: "1. AWS",
        chapter_commands: [
            {
                title: "Interacting with AWS bucket # aws cli",
                explanation: "Use 'aws cli' to interact with AWS buckets",
                language: bash,
                command: "aws cli # bucket interaction",
                command_variation: `##### REQUIREMENTS:
# An AWS bucket is approachble
# AWS CLI installed and is configured with credentials

##### REFERENCE:
# - 

##### DESCRIPTION:
# interact with an AWS bucket using AWS CLI, for example to list the content of a bucket, or copy files between environments

##### START INTERACTION
# config for S3 bucket
Access key \t\t: AKIA609281A5B336D055
Secret key \t\t: ZPfjUt79HN+hcA+VY0TlaAWC5Uw+0iJw/y2Xt3r4
Bucket name \t: randomfacts
region \t\t\t: us-east-1
bucket endpoint \t: http://localhost:54321
cloudfront url. \t: http://facts.htb/randomfacts

# 1. configure the aws CLI
aws configure (# example)

- Access Key ID: AKIA609281A5B336D055
- Secret Access Key: ZPfjUt79HN+hcA+VY0TlaAWC5Uw+0iJw/y2Xt3r4
- Region: us-east-1
- Output format: json

# 2. interacting with the bucket (displays all buckets)
aws s3 ls --endpoint-url http://facts.htb:54321 

# list content of the randomFacts bucket
aws s3 ls s3://randomfacts --endpoint-url http://facts.htb:54321

# download everything on the bucket (loot = local folder)
aws s3 sync s3://randomfacts ./loot --endpoint-url http://facts.htb:54321

# download a specific file from the bucket
aws s3 cp s3://randomfacts/somefile.txt . --endpoint-url http://facts.htb:54321

##### END INTERACTION`
            },
        ]
    },
    {
        chapter: "2. Azure",
        chapter_commands: [
            // {
            //     title: "'<...>' attack",
            //     explanation: "Use '' to ...",
            //     language: bash,
            //     command: "",
            //     command_variation: `##### REQUIREMENTS:
            // <...>
            //
            // ##### REFERENCE:
            // <...>
            //
            // ##### DESCRIPTION:
            // <...>
            //
            // ##### START EXPLOITATION
            // <...>
            //
            // ##### END EXPLOITATION`
            // },
        ]
    },
];